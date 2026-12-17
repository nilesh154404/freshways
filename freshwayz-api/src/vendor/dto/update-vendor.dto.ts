import { PartialType } from '@nestjs/swagger';
import { CreateVendorDto } from './create-vendor.dto';
// import { ApiProperty } from '@nestjs/swagger';           // only used by the disabled userTypeId field
// import { IsNumber, IsOptional } from 'class-validator';  // only used by the disabled userTypeId field

export class UpdateVendorDto extends PartialType(CreateVendorDto) {

    // -------------------------------------------------------------------------
    // DISABLED ON 17-Dec-2026 (security fix, role escalation)
    //
    // Why: PATCH /vendors/:id accepted any userTypeId, so an admin token (stolen
    // or crafted request) could set a vendor's role to 7 = Admin and turn that
    // vendor into an admin. Roles must not be changeable through this API.
    //
    // Effect: the field is no longer accepted. The global ValidationPipe
    // (whitelist: true) silently drops it, so callers that still send it
    // (the admin panel Vendors edit form sends userTypeId: 2) keep working;
    // the vendor's role is simply left unchanged.
    //
    // If vendor sub-types (2–6) are needed later, only allow that list and
    // never 1 (Customer) or 7 (Admin).
    // -------------------------------------------------------------------------
    // @ApiProperty({ required: false })
    // @IsOptional()
    // @IsNumber()
    // userTypeId?: number;
}
