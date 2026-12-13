import { z } from 'zod';

/** For `@Param('id', ID)`: anything that isn't a UUID is answered with 400 before it reaches a query. */
export const ID = { schema: z.uuid() };

/** A project can be addressed by its ID or by the slug from its public URL. */
export const ID_OR_SLUG = { schema: z.string().regex(/^[a-z0-9-]{1,90}$/) };

export const SLUG = { schema: z.string().regex(/^[a-z0-9-]{1,120}$/) };
