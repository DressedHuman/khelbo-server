import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(50),
  email: z.email().toLowerCase(),
  password: z.string().min(6).max(72),
  role: z.enum(['player', 'owner']),
});

export const loginSchema = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(1),
});

export const turfSchema = z
  .object({
    name: z.string().trim().min(3).max(80),
    sport: z.enum(['Football', 'Cricket', 'Badminton']),
    location: z.string().trim().min(3).max(100),
    image: z.url({ protocol: /^https$/ }),
    description: z.string().trim().min(10).max(1000),
    pricePerHour: z.number().min(100).max(100000),
    openHour: z.number().int().min(0).max(23),
    closeHour: z.number().int().min(1).max(24),
  })
  .refine((turf) => turf.closeHour > turf.openHour, 'Closing time must be after opening time');

export const bookingSchema = z.object({
  turfId: z.string(),
  date: z.iso.date(),
  hour: z.number().int().min(0).max(23),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(500),
});

export const userUpdateSchema = z.object({
  role: z.enum(['player', 'owner', 'admin']).optional(),
  blocked: z.boolean().optional(),
});
