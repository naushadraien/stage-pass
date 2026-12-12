import { createZodDto } from 'nestjs-zod';
import { CreateBookingRequestSchema } from '@repo/contracts';

export class CreateBookingDto extends createZodDto(CreateBookingRequestSchema) {}
