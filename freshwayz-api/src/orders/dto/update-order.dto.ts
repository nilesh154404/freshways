import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateOrderDto } from './create-order.dto';

// SECURITY FIX 17-Dec-2026 (audit finding C3): PATCH /orders/:id used to accept every
// CreateOrderDto field, including grandTotal, so the order amount could be changed
// before paying. grandTotal, listedOrders and the customer / vendor / community ids
// are no longer accepted (the global ValidationPipe silently drops them).
// Editable fields: deliveryDate, deliverySlotId, flatNo, floorNo, address, phone.
// Previous version: export class UpdateOrderDto extends PartialType(CreateOrderDto) {}
export class UpdateOrderDto extends PartialType(
  OmitType(CreateOrderDto, ['grandTotal', 'listedOrders', 'customerId', 'vendorId', 'communityId'] as const),
) {}
