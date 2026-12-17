import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { CreateOrderReturnDto } from './dto/create-order-return.dto';
import { UpdateOrderReturnDto } from './dto/update-order-return.dto';
import { OrderReturn } from './entities/order-return.entity';
import { Customer } from 'src/customer/entities/customer.entity';
import { Order } from 'src/orders/entities/order.entity';
import { Product } from 'src/products/entities/product.entity';
import { paginate, PaginatedResponse } from 'src/helpers/pagination/pagination';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';

@Injectable()
export class OrderReturnService {
  constructor(
    @InjectRepository(OrderReturn)
    private readonly orderReturnRepo: Repository<OrderReturn>,
    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
  ) {}

  async create(createOrderReturnDto: CreateOrderReturnDto): Promise<OrderReturn> {
    const { customerId, orderId, productId, productName, contactName, reason, imageUrl } = createOrderReturnDto;

    const customer = await this.customerRepo.findOneBy({ id: customerId });
    if (!customer) {
      throw new NotFoundException(`Customer with ID ${customerId} not found`);
    }

    const order = await this.orderRepo.findOneBy({ id: orderId });
    if (!order) {
      throw new NotFoundException(`Order with ID ${orderId} not found`);
    }

    let product: Product | null = null;
    if (productId) {
      product = await this.productRepo.findOneBy({ id: productId });
    }

    // Check if return request already exists for this order + product
    const existing = await this.orderReturnRepo.findOne({
      where: {
        order: { id: orderId },
        product: productId ? { id: productId } : IsNull(),
        productName: productId ? undefined : (productName || IsNull()),
      },
    });

    if (existing) {
      throw new BadRequestException('A return/cancellation request has already been submitted for this item.');
    }

    const orderReturn = this.orderReturnRepo.create({
      customer,
      order,
      product,
      productName: productName || (product ? product.label : null),
      contactName,
      reason,
      imageUrl,
      status: 'PENDING',
    });

    return this.orderReturnRepo.save(orderReturn);
  }

  async findAll(dto?: RangeDTO): Promise<PaginatedResponse<OrderReturn>> {
    const qb = this.orderReturnRepo.createQueryBuilder('orderReturn')
      .leftJoinAndSelect('orderReturn.customer', 'customer')
      .leftJoinAndSelect('orderReturn.order', 'order')
      .leftJoinAndSelect('orderReturn.product', 'product')
      .orderBy('orderReturn.createdAt', 'DESC')
      .addOrderBy('orderReturn.id', 'DESC');

    return paginate(qb, dto);
  }

  async findByCustomerId(customerId: number, dto?: RangeDTO): Promise<PaginatedResponse<OrderReturn>> {
    const qb = this.orderReturnRepo.createQueryBuilder('orderReturn')
      .leftJoinAndSelect('orderReturn.customer', 'customer')
      .leftJoinAndSelect('orderReturn.order', 'order')
      .leftJoinAndSelect('orderReturn.product', 'product')
      .where('orderReturn.customerId = :customerId', { customerId })
      .orderBy('orderReturn.createdAt', 'DESC')
      .addOrderBy('orderReturn.id', 'DESC');

    return paginate(qb, dto);
  }

  async findByVendorId(vendorId: number, dto?: RangeDTO): Promise<PaginatedResponse<OrderReturn>> {
    const qb = this.orderReturnRepo.createQueryBuilder('orderReturn')
      .leftJoinAndSelect('orderReturn.customer', 'customer')
      .leftJoinAndSelect('orderReturn.order', 'order')
      .leftJoinAndSelect('orderReturn.product', 'product')
      .leftJoinAndSelect('order.vendor', 'orderVendor')
      .leftJoinAndSelect('product.vendor', 'productVendor')
      .where('(orderVendor.id = :vendorId OR productVendor.id = :vendorId)', { vendorId })
      .orderBy('orderReturn.createdAt', 'DESC')
      .addOrderBy('orderReturn.id', 'DESC');

    return paginate(qb, dto);
  }

  async findOne(id: number): Promise<OrderReturn> {
    const request = await this.orderReturnRepo.findOne({
      where: { id },
      relations: ['customer', 'order', 'product'],
    });
    if (!request) {
      throw new NotFoundException(`Refund/Cancel request with ID ${id} not found`);
    }
    return request;
  }

  async update(id: number, updateOrderReturnDto: UpdateOrderReturnDto): Promise<OrderReturn> {
    const request = await this.findOne(id);
    Object.assign(request, updateOrderReturnDto);
    return this.orderReturnRepo.save(request);
  }

  async remove(id: number): Promise<void> {
    const request = await this.findOne(id);
    await this.orderReturnRepo.remove(request);
  }

  // 17-Dec-2026: for Vendor tokens, the request must be on the vendor's own order or product
  // (same rule as findByVendorId / confirmCancel). Admin and other callers pass through.
  async assertVendorOwnsRequest(id: number, user?: any): Promise<void> {
    if (!user || user.role?.toLowerCase() !== 'vendor') return;
    const request = await this.orderReturnRepo.findOne({
      where: { id },
      relations: ['order', 'order.vendor', 'product', 'product.vendor'],
    });
    if (!request) {
      throw new NotFoundException(`Refund/Cancel request with ID ${id} not found`);
    }
    const vendorId = Number(user.profileId);
    const ownsOrder = request.order?.vendor?.id === vendorId;
    const ownsProduct = request.product?.vendor?.id === vendorId;
    if (!ownsOrder && !ownsProduct) {
      throw new ForbiddenException('You can only access cancellation requests for your own orders');
    }
  }

  async confirmCancel(id: number, user?: any): Promise<OrderReturn> {
    const request = await this.orderReturnRepo.findOne({
      where: { id },
      relations: ['order', 'order.vendor', 'product', 'product.vendor'],
    });
    if (!request) {
      throw new NotFoundException(`Refund/Cancel request with ID ${id} not found`);
    }

    // 17-Dec-2026: a Vendor may only approve requests on their own order or product
    // (same rule as findByVendorId). Admin calls are unchanged.
    if (user && user.role?.toLowerCase() === 'vendor') {
      const vendorId = Number(user.profileId);
      const ownsOrder = request.order?.vendor?.id === vendorId;
      const ownsProduct = request.product?.vendor?.id === vendorId;
      if (!ownsOrder && !ownsProduct) {
        throw new ForbiddenException('You can only approve cancellation requests for your own orders');
      }
    }

    request.status = 'CANCELLED';
    const savedRequest = await this.orderReturnRepo.save(request);

    if (request.order) {
      request.order.orderStatus = 'CANCELLED';
      await this.orderRepo.save(request.order);
    }

    return savedRequest;
  }
}
