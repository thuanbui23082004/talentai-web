import { z } from 'zod';

export const hotJobOperationSchema = z.object({
  jobId: z.uuid(),
  requestId: z.uuid().nullish(),
  status: z.enum(['NONE', 'PENDING', 'GRANTED', 'REJECTED']),
  errorCode: z.string().nullish(),
  grantId: z.uuid().nullish(),
  hotUntil: z.iso.datetime({ offset: true }).nullish(),
});
