import { BadRequestException, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { paginate, PaginatedResponse } from 'src/helpers/pagination/pagination';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';
import { Order } from './entities/order.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { Customer } from 'src/customer/entities/customer.entity';
import { Vendor } from 'src/vendor/entities/vendor.entity';
import { Community } from 'src/community/entities/community.entity';
import { ListedOrder } from 'src/listed-order/entities/listed-order.entity';
import { CreateNewOrderDto } from './dto/create-new-order.dto';
import { Product } from 'src/products/entities/product.entity';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { PlaceOrderFromProductListDto } from './dto/place-order-from-product-list.dto';
import { DeliverySlot } from 'src/delivery-slot/entities/delivery-slot.entity';
import { VendorSubscriptionPlan } from 'src/vendor-subscription-plan/entities/vendor-subscription-plan.entity';
import { ProductDiscountService } from 'src/product-discount/product-discount.service';
import { DailyPrice } from 'src/daily-price/entities/daily-price.entity';
import { CustomerProduct } from 'src/customer-product-list/entities/customer-product.entity';
import { ListedOrderCustomization } from 'src/listed-order/entities/listed-order-customization.entity';
import { ProductCustomizationOption } from 'src/products/entities/product-customization-option.entity';
import { In } from 'typeorm';

interface OrderFilter {
  customerId?: number;
  vendorId?: number;
  communityId?: number;
  orderStatus?: string;
  paymentStatus?: string;
  startDate?: string; // ISO date string
  endDate?: string;   // ISO date string
  deliveryDate?: string; // ISO date string
  page?: any;
  limit?: any;
}

@Injectable()
export class OrderService {
  constructor(
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(Customer) private readonly customerRepo: Repository<Customer>,
    @InjectRepository(Vendor) private readonly vendorRepo: Repository<Vendor>,
    @InjectRepository(Community) private readonly communityRepo: Repository<Community>,
    @InjectRepository(ListedOrder) private readonly listedOrderRepo: Repository<ListedOrder>,
    @InjectRepository(DeliverySlot) private readonly deliverySlotRepo: Repository<DeliverySlot>,
    @InjectRepository(VendorSubscriptionPlan) private readonly vendorSubscriptionPlanRepo: Repository<VendorSubscriptionPlan>,
    @InjectRepository(DailyPrice) private readonly dailyPriceRepo: Repository<DailyPrice>,
    @InjectRepository(CustomerProduct) private readonly customerProductRepo: Repository<CustomerProduct>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(ListedOrderCustomization)
    private readonly listedOrderCustomizationRepo: Repository<ListedOrderCustomization>,

    @InjectRepository(ProductCustomizationOption)
    private readonly customOptionRepo: Repository<ProductCustomizationOption>,

    private readonly discountService: ProductDiscountService,

  ) { }

  // ----------------------------------------------------------
  // CREATE NEW ORDER
  // ----------------------------------------------------------
  async createNew(createDto: CreateNewOrderDto, user?: any): Promise<Order> {
    const { customerId, vendorId, vendorSubscriptionPlanId, communityId, listedOrders, deliveryDate, deliverySlotId } = createDto;

    console.log(createDto);

    // Validate Relations
    const customer = await this.customerRepo.findOne({ where: { id: customerId } });
    if (!customer) throw new NotFoundException('Customer not found');

    if (customer.isActive === false) {
      throw new BadRequestException('This customer account has been deactivated');
    }

    if (user && user.role?.toLowerCase() === 'customer' && user.profileId !== customerId) {
      throw new ForbiddenException('You cannot place an order for another customer account');
    }

    const vendor = vendorId
      ? await this.vendorRepo.findOne({ where: { id: vendorId } })
      : null;

    if (vendorId && !vendor) throw new NotFoundException('Vendor not found');

    const community = await this.communityRepo.findOne({
      where: { id: communityId },
    });
    if (!community) throw new NotFoundException('Community not found');

    if (!community) throw new NotFoundException('Community not found');

    let deliverySlot: DeliverySlot | null = null;
    if (deliverySlotId) {
      deliverySlot = await this.deliverySlotRepo.findOneBy({ id: deliverySlotId });
    }
    let vendorSubscriptionPlan: VendorSubscriptionPlan | undefined;

    if (vendorSubscriptionPlanId) {
      vendorSubscriptionPlan =
        await this.vendorSubscriptionPlanRepo.findOneBy({
          id: vendorSubscriptionPlanId,
        }) ?? undefined;
    }
    // const deliverySlot = await this.deliverySlotRepo.findOneBy({ id: deliverySlotId });

    // Create Order
    const order = this.orderRepo.create({
      customer,
      vendor,
      community,
      deliveryDate: deliveryDate ? new Date(deliveryDate) : null,
      grandTotal: createDto.grandTotal || 0,
      deliverySlot,
      listedOrders: [],
      vendorSubscriptionPlan,
      flatNo: createDto.flatNo !== undefined ? createDto.flatNo : customer.flatNo,
      floorNo: createDto.floorNo !== undefined ? createDto.floorNo : customer.floorNo,
      address: createDto.address !== undefined ? createDto.address : customer.address,
      phone: createDto.phone !== undefined ? createDto.phone : customer.phone,
    });

    // ---------------------------
    // Handle Listed Orders
    // ---------------------------
    let total = 0;
    const now = new Date();

    const allCustomizationsToSave: ListedOrderCustomization[] = [];

    if (listedOrders && listedOrders.length > 0) {
      for (const item of listedOrders) {
        const listedOrder = new ListedOrder();
        listedOrder.order = order;
        listedOrder.notes = item.notes || null;
        listedOrder.productName = item.productName ?? null;
        if (!item.quantity || item.quantity <= 0) {
          throw new BadRequestException('Quantity for product ID ' + item.productId + ' must be at least 1');
        }
        listedOrder.quantity = item.quantity;

        if (!item.productId) {
          throw new BadRequestException('Product ID is required in listedOrders');
        }

        // Fetch product + discounts
        const product = await this.productRepo.findOne({
          where: { id: item.productId },
          relations: ['discounts'],
        });
        if (!product) throw new NotFoundException(`Product ID ${item.productId} not found`);
        listedOrder.product = product;

        // Fetch active daily price
        const dailyPrice = await this.dailyPriceRepo.findOne({
          where: { product: { id: item.productId }, isActive: true },
        });
        if (!dailyPrice) throw new NotFoundException(`Active price for product ${item.productId} not found`);

        // Calculate customizations total
        let customizationsTotal = 0;
        if (item.customizations && item.customizations.length > 0) {
          const optionIds = item.customizations.map(c => c.optionId);
          const dbOptions = await this.customOptionRepo.find({
            where: { id: In(optionIds) },
          });
          for (const opt of dbOptions) {
            customizationsTotal += Number(opt.additionalPrice || 0);
          }
        }

        const basePrice = Number(dailyPrice.amount) + customizationsTotal;
        listedOrder.amount = basePrice;

        // Find applicable discount
        const activeDiscount = product.discounts.find(d =>
          d.isActive &&
          d.startDate <= now &&
          d.endDate >= now &&
          (item.quantity ?? 0) >= (d.minCartQuantity ?? 0)
        );

        if (activeDiscount && item.quantity) {
          const discountResult = this.discountService.calculatePrice(
            basePrice,
            item.quantity,
            activeDiscount
          );

          listedOrder.discountedAmount = discountResult.finalTotal ?? null;
          listedOrder.productDiscount = activeDiscount;
        } else {
          listedOrder.discountedAmount = basePrice * (item.quantity ?? 1);
          listedOrder.productDiscount = null;
        }

        // Accumulate total using discounted amount
        total += listedOrder.discountedAmount ?? 0;

        order.listedOrders.push(listedOrder);
      }
    }

    // Set grand total
    // Strictly enforce server-calculated total from active daily_price + discounts + customizations
    order.grandTotal = total;

    const saved = await this.orderRepo.save(order);
    
    // Explicitly save customizations now that ListedOrders have generated IDs
    if (listedOrders && listedOrders.length > 0 && saved.listedOrders && saved.listedOrders.length > 0) {
      for (let i = 0; i < listedOrders.length; i++) {
        const originalItem = listedOrders[i];
        const savedListedOrder = saved.listedOrders[i]; // TypeORM preserves array order on save
        
        if (originalItem.customizations && originalItem.customizations.length > 0) {
          const optionIds = originalItem.customizations.map(c => c.optionId);
          const options = await this.customOptionRepo.find({
            where: { id: In(optionIds) },
            relations: ['group']
          });

          for (const cust of originalItem.customizations) {
            const option = options.find(o => o.id === cust.optionId);
            if (!option) continue;

            const loc = this.listedOrderCustomizationRepo.create({
              customizationGroup: option.group,
              customizationOption: option,
              additionalPrice: cust.additionalPrice,
              listedOrder: { id: savedListedOrder.id } as any, // Prevent circular graph traversal during save
            });
            await this.listedOrderCustomizationRepo.save(loc);
          }
        }
      }
    }

    const found = await this.orderRepo.findOne({
      where: { id: saved.id },
      relations: [
        'customer', 'vendor', 'listedOrders', 'listedOrders.product',
        'listedOrders.customizations', 'listedOrders.customizations.customizationGroup', 'listedOrders.customizations.customizationOption',
        'deliverySlot', 'vendorSubscriptionPlan', 'community', 'payments'
      ],
    });
    if (!found) {
      throw new NotFoundException(`Order with ID ${saved.id} not found`);
    }
    return found;
  }

  async updateStatus(orderId: number, dto: UpdateOrderStatusDto): Promise<Order> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundException(`Order with ID ${orderId} not found`);
    }

    order.orderStatus = dto.status;
    return this.orderRepo.save(order);
  }

  // order.service.ts
  // ----------------------------------------------------------
  // PLACE ORDER FROM CUSTOMER PRODUCT LIST
  // ----------------------------------------------------------
  async placeOrderFromProductList(dto: PlaceOrderFromProductListDto, user?: any): Promise<Order> {
    const { customerId, communityId, vendorSubscriptionPlanId } = dto;

    if (user && user.role?.toLowerCase() === 'customer' && user.profileId !== customerId) {
      throw new ForbiddenException('You cannot place an order for another customer account');
    }

    // Fetch customer with communities
    const customer = await this.customerRepo.findOne({ 
      where: { id: customerId },
      relations: ['communities'],
    });
    if (!customer) throw new NotFoundException('Customer not found');

    // Resolve community with fallbacks
    let community: Community | null = null;
    if (communityId) {
      community = await this.communityRepo.findOne({ where: { id: communityId } });
    } else if (customer.communities && customer.communities.length > 0) {
      community = customer.communities[0];
    } else {
      // Fallback to community ID 1 or the first community in the database
      community = await this.communityRepo.findOne({ where: { id: 1 } });
      if (!community) {
        const allCommunities = await this.communityRepo.find();
        if (allCommunities.length > 0) {
          community = allCommunities[0];
        }
      }
    }
    if (!community) throw new NotFoundException('Community not found');

    // Fetch vendor subscription plan with vendor info
    const plan = await this.vendorSubscriptionPlanRepo.findOne({
      where: { id: vendorSubscriptionPlanId },
      relations: ['vendor'],
    });
    if (!plan) throw new NotFoundException('Subscription plan not found');

    const vendor = plan.vendor;

    // Fetch all product list items for this customer and plan
    const productListItems = await this.customerProductRepo.find({
      where: {
        customer: { id: customerId },
        vendorSubscriptionPlan: { id: vendorSubscriptionPlanId },
      },
      relations: ['product', 'product.discounts'],
    });

    if (!productListItems || productListItems.length === 0) {
      throw new BadRequestException('No products in the list for this subscription plan');
    }

    // Create the order
    const order = this.orderRepo.create({
      customer,
      vendor,
      community,
      vendorSubscriptionPlan: plan,
      orderStatus: 'PENDING',
      paymentStatus: 'PENDING',
      grandTotal: 0,
      flatNo: dto.flatNo !== undefined ? dto.flatNo : customer.flatNo,
      floorNo: dto.floorNo !== undefined ? dto.floorNo : customer.floorNo,
      address: dto.address !== undefined ? dto.address : customer.address,
      phone: dto.phone !== undefined ? dto.phone : customer.phone,
    });

    const savedOrder = await this.orderRepo.save(order);

    // Create listed orders from customer product list
    let totalAmount = 0;
    const listedOrders: ListedOrder[] = [];
    const now = new Date();

    for (const item of productListItems) {
      let unitPrice = item.amount ? Number(item.amount) : 0;

      // Fallback: If unitPrice is 0 or not saved, look up the active DailyPrice for the product
      if (unitPrice <= 0 && item.product) {
        let dailyPrice: DailyPrice | null = null;
        if (vendor) {
          dailyPrice = await this.dailyPriceRepo.findOne({
            where: { product: { id: item.product.id }, vendor: { id: vendor.id }, isActive: true },
            order: { id: 'DESC' },
          });
        }
        if (!dailyPrice) {
          dailyPrice = await this.dailyPriceRepo.findOne({
            where: { product: { id: item.product.id }, isActive: true },
            order: { id: 'DESC' },
          });
        }
        if (dailyPrice) {
          unitPrice = Number(dailyPrice.amount);
        }
      }

      // Calculate Customizations
      let customizationsTotal = 0;
      let matchedOptions: ProductCustomizationOption[] = [];
      if (item.customizationOptionIds && item.customizationOptionIds.length > 0) {
        matchedOptions = await this.customOptionRepo.find({
          where: { id: In(item.customizationOptionIds) },
          relations: ['group'],
        });
        for (const opt of matchedOptions) {
          customizationsTotal += Number(opt.additionalPrice || 0);
        }
      }

      const basePrice = unitPrice + customizationsTotal;
      const quantity = item.quantity ? Number(item.quantity) : 1;

      // Check for active discounts on product (same logic as createNew)
      let lineTotal = basePrice * quantity;
      let appliedDiscount: any = null;

      if (item.product?.discounts && item.product.discounts.length > 0) {
        const activeDiscount = item.product.discounts.find(d =>
          d.isActive &&
          d.startDate <= now &&
          d.endDate >= now &&
          quantity >= (d.minCartQuantity ?? 0)
        );

        if (activeDiscount) {
          const discountResult = this.discountService.calculatePrice(
            basePrice,
            quantity,
            activeDiscount
          );
          lineTotal = discountResult.finalTotal ?? (basePrice * quantity);
          appliedDiscount = activeDiscount;
        }
      }

      const listedOrder = this.listedOrderRepo.create({
        order: savedOrder,
        product: item.product || null,
        productName: item.productName || item.product?.label || null,
        quantity: quantity,
        amount: basePrice,
        discountedAmount: lineTotal,
        productDiscount: appliedDiscount,
        notes: item.notes || null,
      });
      await this.listedOrderRepo.save(listedOrder);
      listedOrders.push(listedOrder);
      
      // Process Customizations
      for (const option of matchedOptions) {
        const loCustomization = this.listedOrderCustomizationRepo.create({
          listedOrder: listedOrder,
          customizationGroup: option.group,
          customizationOption: option,
          additionalPrice: option.additionalPrice, // snapshot the price at order time
        });
        await this.listedOrderCustomizationRepo.save(loCustomization);
      }

      totalAmount += lineTotal;
    }

    // Update order with total amount
    savedOrder.grandTotal = totalAmount;
    const finalOrder = await this.orderRepo.save(savedOrder);

    console.log(`Order #${finalOrder.id} placed successfully from product list`);

    const found = await this.orderRepo.findOne({
      where: { id: finalOrder.id },
      relations: [
        'customer', 'vendor', 'listedOrders', 'listedOrders.product', 
        'listedOrders.customizations', 'listedOrders.customizations.customizationGroup', 'listedOrders.customizations.customizationOption',
        'deliverySlot', 'vendorSubscriptionPlan', 'community', 'payments'
      ],
    });
    if (!found) {
      throw new NotFoundException(`Order with ID ${finalOrder.id} not found`);
    }
    return found;
  }

  async findByCustomerId(customerId: number, dto?: RangeDTO): Promise<PaginatedResponse<Order>> {
    const qb = this.orderRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.customer', 'customer')
      .leftJoinAndSelect('order.vendor', 'vendor')
      .leftJoinAndSelect('order.listedOrders', 'listedOrders')
      .leftJoinAndSelect('listedOrders.product', 'product')
      .leftJoinAndSelect('listedOrders.customizations', 'customizations')
      .leftJoinAndSelect('customizations.customizationGroup', 'customizationGroup')
      .leftJoinAndSelect('customizations.customizationOption', 'customizationOption')
      .leftJoinAndSelect('order.deliverySlot', 'deliverySlot')
      .leftJoinAndSelect('order.vendorSubscriptionPlan', 'vendorSubscriptionPlan')
      .leftJoinAndSelect('order.community', 'community')
      .leftJoinAndSelect('order.payments', 'payments')
      .where('order.customerId = :customerId', { customerId })
      .andWhere('order.isDeleted = false')
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'DESC');

    return paginate(qb, dto);
  }

  async create(createOrderDto: CreateOrderDto): Promise<Order> {
    const { customerId, vendorId, communityId, listedOrders, deliveryDate, grandTotal, deliverySlotId } = createOrderDto;

    const customer = await this.customerRepo.findOneBy({ id: customerId });
    if (!customer) throw new NotFoundException('Customer not found');

    let vendor: Vendor | null = null; // explicitly allow null

    if (vendorId) {
      vendor = await this.vendorRepo.findOneBy({ id: vendorId });
      if (!vendor) throw new NotFoundException('Vendor not found');
    }

    let deliverySlot: DeliverySlot | null = null;

    if (deliverySlotId) {
      deliverySlot = await this.deliverySlotRepo.findOneBy({ id: deliverySlotId });
      if (!deliverySlot) throw new NotFoundException('Delivery slot not found');
    }
    const community = await this.communityRepo.findOneBy({ id: communityId });
    if (!community) throw new NotFoundException('Community not found');

    const order = this.orderRepo.create({
      customer,
      vendor,
      community,
      deliveryDate: deliveryDate ? new Date(deliveryDate) : null,
      grandTotal: grandTotal || 0,
      deliverySlot,
      flatNo: createOrderDto.flatNo !== undefined ? createOrderDto.flatNo : customer.flatNo,
      floorNo: createOrderDto.floorNo !== undefined ? createOrderDto.floorNo : customer.floorNo,
      address: createOrderDto.address !== undefined ? createOrderDto.address : customer.address,
      phone: createOrderDto.phone !== undefined ? createOrderDto.phone : customer.phone,
    });

    const savedOrder = await this.orderRepo.save(order);

    if (listedOrders?.length) {
      const orders = listedOrders.map(lo => this.listedOrderRepo.create({ ...lo, order: savedOrder }));
      await this.listedOrderRepo.save(orders);
      savedOrder.listedOrders = orders;
    }

    return savedOrder;
  }

  // async findAll(): Promise<Order[]> {
  //   return this.orderRepo.find({ relations: ['customer', 'vendor','listedOrders.product', 'community', 'listedOrders', 'payments'] });
  // }
  async findAll(filters: OrderFilter): Promise<PaginatedResponse<Order>> {
    const qb = this.orderRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.customer', 'customer')
      .leftJoinAndSelect('order.vendor', 'vendor')
      .leftJoinAndSelect('order.community', 'community')
      .leftJoinAndSelect('order.listedOrders', 'listedOrders')
      .leftJoinAndSelect('listedOrders.product', 'product')
      .leftJoinAndSelect('product.vendor', 'productVendor')
      .leftJoinAndSelect('listedOrders.customizations', 'customizations')
      .leftJoinAndSelect('customizations.customizationGroup', 'customizationGroup')
      .leftJoinAndSelect('customizations.customizationOption', 'customizationOption')
      .leftJoinAndSelect('order.deliverySlot', 'deliverySlot')
      .leftJoinAndSelect('order.vendorSubscriptionPlan', 'vendorSubscriptionPlan')
      .leftJoinAndSelect('order.payments', 'payments')
      .where('order.isDeleted = false');

    if (filters.customerId) {
      qb.andWhere('order.customerId = :customerId', { customerId: filters.customerId });
    }

    if (filters.vendorId) {
      qb.andWhere('(order.vendorId = :vendorId OR productVendor.id = :vendorId)', { vendorId: filters.vendorId });
    }

    if (filters.communityId) {
      qb.andWhere('order.communityId = :communityId', { communityId: filters.communityId });
    }

    if (filters.orderStatus) {
      qb.andWhere('order.orderStatus = :orderStatus', { orderStatus: filters.orderStatus });
    }

    if (filters.paymentStatus) {
      qb.andWhere('order.paymentStatus = :paymentStatus', { paymentStatus: filters.paymentStatus });
    }

    if (filters.startDate) {
      qb.andWhere('order.createdAt >= :startDate', { startDate: filters.startDate });
    }

    if (filters.endDate) {
      qb.andWhere('order.createdAt <= :endDate', { endDate: filters.endDate });
    }

    if (filters.deliveryDate) {
      qb.andWhere('order.deliveryDate = :deliveryDate', { deliveryDate: filters.deliveryDate });
    }

    qb.orderBy('order.createdAt', 'DESC').addOrderBy('order.id', 'DESC');

    const result = await paginate(qb, { page: filters.page, limit: filters.limit });

    if (filters.vendorId) {
      const vendorIdNum = Number(filters.vendorId);
      result.data.forEach(order => {
        // If the order itself doesn't belong strictly to this vendor,
        // it means we are in a mixed order scenario. We only want to show
        // the grandTotal for the items this vendor is responsible for.
        if (order.vendor?.id !== vendorIdNum && order.listedOrders) {
          let vendorTotal = 0;
          for (const item of order.listedOrders) {
            const itemTotal = Number(item.discountedAmount !== null ? item.discountedAmount : item.amount) || 0;
            vendorTotal += itemTotal;
          }
          order.grandTotal = vendorTotal; // Override the total so the vendor only sees their share
        }
      });
    }

    return result;
  }
  async findOne(id: number): Promise<Order> {
    const order = await this.orderRepo.findOne({
      where: { id },
      relations: ['customer', 'vendor', 'community', 'listedOrders', 'listedOrders.product', 'listedOrders.customizations', 'listedOrders.customizations.customizationGroup', 'listedOrders.customizations.customizationOption', 'payments', 'deliverySlot', 'vendorSubscriptionPlan'],
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }
  async findOneByVendorServicePlan(
    id: number,
    customerId: number,
  ): Promise<ListedOrder[]> {
    const order = await this.orderRepo.findOne({
      where: {
        vendorSubscriptionPlan: { id },
        customer: { id: customerId },
      },
      relations: [
        // 'customer',
        // 'vendor',
        // 'community',
        'listedOrders',
        'listedOrders.product',
        'listedOrders.customizations',
        'listedOrders.customizations.customizationGroup',
        'listedOrders.customizations.customizationOption',
        // 'payments',
      ],
      order: {
        id: 'DESC',
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order.listedOrders;
  }


  async update(id: number, updateOrderDto: UpdateOrderDto): Promise<Order> {
    const order = await this.findOne(id);
    Object.assign(order, updateOrderDto);
    return this.orderRepo.save(order);
  }

  async remove(id: number): Promise<void> {
    const order = await this.findOne(id);
    order.isDeleted = true;
    await this.orderRepo.save(order);
  }

  async getOrdersByCustomer(customerId: number, dto?: RangeDTO): Promise<PaginatedResponse<Order>> {
    const qb = this.orderRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.vendor', 'vendor')
      .leftJoinAndSelect('order.community', 'community')
      .leftJoinAndSelect('order.listedOrders', 'listedOrders')
      .leftJoinAndSelect('listedOrders.product', 'product')
      .leftJoinAndSelect('order.deliverySlot', 'deliverySlot')
      .leftJoinAndSelect('order.vendorSubscriptionPlan', 'vendorSubscriptionPlan')
      .leftJoinAndSelect('order.payments', 'payments')
      .where('order.customerId = :customerId', { customerId })
      .andWhere('order.isDeleted = false')
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'DESC');

    return paginate(qb, dto);
  }

  async getOrdersByVendor(vendorId: number, dto?: RangeDTO): Promise<PaginatedResponse<Order>> {
    const qb = this.orderRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.customer', 'customer')
      .leftJoinAndSelect('order.community', 'community')
      .leftJoinAndSelect('order.listedOrders', 'listedOrders')
      .leftJoinAndSelect('listedOrders.product', 'product')
      .leftJoinAndSelect('order.deliverySlot', 'deliverySlot')
      .leftJoinAndSelect('order.vendorSubscriptionPlan', 'vendorSubscriptionPlan')
      .leftJoinAndSelect('order.payments', 'payments')
      .where('order.vendorId = :vendorId', { vendorId })
      .andWhere('order.isDeleted = false')
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'DESC');

    return paginate(qb, dto);
  }

  // 17-Dec-2026: a vendor may access an order if it is their order, or if any product in it
  // belongs to them (same rule as the vendor filter in findAll for mixed orders).
  async assertVendorCanAccessOrder(orderId: number, vendorId: number): Promise<void> {
    const order = await this.orderRepo.findOne({
      where: { id: orderId },
      relations: ['vendor', 'listedOrders', 'listedOrders.product', 'listedOrders.product.vendor'],
    });
    if (!order) throw new NotFoundException('Order not found');
    const ownsOrder = order.vendor?.id === vendorId;
    const ownsProduct = (order.listedOrders || []).some((lo) => lo.product?.vendor?.id === vendorId);
    if (!ownsOrder && !ownsProduct) {
      throw new ForbiddenException('You can only view your own orders');
    }
  }

  // 17-Dec-2026: a vendor may only read orders of a subscription plan that belongs to them.
  async assertVendorOwnsPlan(planId: number, vendorId: number): Promise<void> {
    const plan = await this.vendorSubscriptionPlanRepo.findOne({
      where: { id: planId },
      relations: ['vendor'],
    });
    if (!plan) throw new NotFoundException('Subscription plan not found');
    if (plan.vendor?.id !== vendorId) {
      throw new ForbiddenException('You can only view orders for your own subscription plans');
    }
  }

  async findPendingByProductId(productId: number, dto?: RangeDTO, user?: any): Promise<PaginatedResponse<Order>> {
    // 17-Dec-2026: a Vendor may only see pending orders for products they own.
    // Admin calls (and internal calls without a user) are unchanged.
    if (user && user.role?.toLowerCase() === 'vendor') {
      const product = await this.productRepo.findOne({
        where: { id: productId },
        relations: ['vendor'],
      });
      if (!product) throw new NotFoundException(`Product ID ${productId} not found`);
      if (!product.vendor || product.vendor.id !== Number(user.profileId)) {
        throw new ForbiddenException('You can only view orders for your own products');
      }
    }

    const qb = this.orderRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.customer', 'customer')
      .leftJoinAndSelect('order.listedOrders', 'listedOrders')
      .leftJoinAndSelect('listedOrders.product', 'product')
      .where('product.id = :productId', { productId })
      .andWhere('order.orderStatus IN (:...statuses)', {
        statuses: ['PENDING', 'CONFIRMED', 'PROCESSING'],
      })
      .andWhere('order.isDeleted = false')
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'DESC');

    return paginate(qb, dto);
  }
}
