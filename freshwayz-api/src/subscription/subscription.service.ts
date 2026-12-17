import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subscription } from './entities/subscription.entity';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { Customer } from 'src/customer/entities/customer.entity';
import { VendorSubscriptionPlan } from 'src/vendor-subscription-plan/entities/vendor-subscription-plan.entity';
import { paginate, PaginatedResponse } from 'src/helpers/pagination/pagination';
import { RangeDTO } from 'src/helpers/pagination/dto/range.dto';

@Injectable()
export class SubscriptionService {
  constructor(
    @InjectRepository(Subscription)
    private readonly subscriptionRepo: Repository<Subscription>,

    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,

    @InjectRepository(VendorSubscriptionPlan)
    private readonly planRepo: Repository<VendorSubscriptionPlan>,
  ) {}

  async create(dto: CreateSubscriptionDto) {
    const customer = await this.customerRepo.findOne({ where: { id: dto.customerId } });
    if (!customer) throw new NotFoundException('Customer not found');

    const plan = await this.planRepo.findOne({ where: { id: dto.planId } });
    if (!plan) throw new NotFoundException('Subscription plan not found');

    const existing = await this.subscriptionRepo.findOne({
      where: {
        customer: { id: dto.customerId },
        plan: { id: dto.planId },
        active: true,
      },
    });

    if (existing) {
      throw new BadRequestException('Customer already has an active subscription for this plan');
    }

    const subscription = this.subscriptionRepo.create({
      customer,
      plan,
      active: dto.active ?? true,
    });

    return this.subscriptionRepo.save(subscription);
  }

  // vendorId (17-Dec-2026): when called by a Vendor token, only that vendor's plans are returned.
  // Admin calls pass no vendorId and get everything, as before.
  async findAll(dto?: RangeDTO, vendorId?: number): Promise<PaginatedResponse<Subscription>> {
    const qb = this.subscriptionRepo.createQueryBuilder('subscription')
      .leftJoinAndSelect('subscription.customer', 'customer')
      .leftJoinAndSelect('subscription.plan', 'plan')
      .leftJoinAndSelect('plan.vendor', 'vendor')
      .orderBy('subscription.id', 'DESC');

    if (vendorId !== undefined) {
      qb.where('vendor.id = :vendorId', { vendorId });
    }

    return paginate(qb, dto);
  }

  async findOne(id: number) {
    const subscription = await this.subscriptionRepo.findOne({
      where: { id },
      relations: ['customer', 'plan', 'plan.vendor'],
    });

    if (!subscription) throw new NotFoundException('Subscription not found');
    return subscription;
  }

  async update(id: number, dto: UpdateSubscriptionDto) {
    const subscription = await this.findOne(id);

    if (dto.active === true) {
      const existing = await this.subscriptionRepo.findOne({
        where: {
          customer: { id: dto.customerId ?? subscription.customer.id },
          plan: { id: dto.planId ?? subscription.plan.id },
          active: true,
        },
      });

      if (existing && existing.id !== id) {
        throw new BadRequestException(
          'Customer already has an active subscription for this plan',
        );
      }
    }

    Object.assign(subscription, dto);
    return this.subscriptionRepo.save(subscription);
  }

  async remove(id: number) {
    const subscription = await this.findOne(id);
    return this.subscriptionRepo.remove(subscription);
  }

  // 🔹 New methods
  async findByCustomer(customerId: number, onlyActive = false, dto?: RangeDTO): Promise<PaginatedResponse<Subscription>> {
    const qb = this.subscriptionRepo.createQueryBuilder('subscription')
      .leftJoinAndSelect('subscription.customer', 'customer')
      .leftJoinAndSelect('subscription.plan', 'plan')
      .leftJoinAndSelect('plan.vendor', 'vendor')
      .where('customer.id = :customerId', { customerId })
      .orderBy('subscription.id', 'DESC');

    if (onlyActive) {
      qb.andWhere('subscription.active = :active', { active: true });
    }

    return paginate(qb, dto);
  }

  async findByVendor(vendorId: number, onlyActive = false, dto?: RangeDTO): Promise<PaginatedResponse<Subscription>> {
    const qb = this.subscriptionRepo.createQueryBuilder('subscription')
      .leftJoinAndSelect('subscription.customer', 'customer')
      .leftJoinAndSelect('subscription.plan', 'plan')
      .leftJoinAndSelect('plan.vendor', 'vendor')
      .where('vendor.id = :vendorId', { vendorId })
      .orderBy('subscription.id', 'DESC');

    if (onlyActive) {
      qb.andWhere('subscription.active = :active', { active: true });
    }

    return paginate(qb, dto);
  }

  async findByCustomerAndVendor(customerId: number, vendorId: number, onlyActive = false, dto?: RangeDTO): Promise<PaginatedResponse<Subscription>> {
    const qb = this.subscriptionRepo.createQueryBuilder('subscription')
      .leftJoinAndSelect('subscription.customer', 'customer')
      .leftJoinAndSelect('subscription.plan', 'plan')
      .leftJoinAndSelect('plan.vendor', 'vendor')
      .where('customer.id = :customerId', { customerId })
      .andWhere('vendor.id = :vendorId', { vendorId })
      .orderBy('subscription.id', 'DESC');

    if (onlyActive) {
      qb.andWhere('subscription.active = :active', { active: true });
    }

    return paginate(qb, dto);
  }
}
