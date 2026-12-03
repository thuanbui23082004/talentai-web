import { z } from 'zod';
import { managedJobSchema, adminJobPageSchema, jobStatuses } from '@/features/admin/schemas/jobs';
import { uuid, instant, moderationReason, paging, backendPage, pageMeta, reply, moderationError, finishError, moderationContext, exclusiveWrite } from './moderation-upstream';

const route = /^\/api\/bff\/admin\/jobs(?:\/([^/]+)(?:\/(approve|reject|hide|lock|restore|soft-delete))?)?$/;
const backendStatuses = ['DRAFT','PENDING_REVIEW','ACTIVE','REJECTED','PAUSED','CLOSED','EXPIRED','HIDDEN'] as const;
const stateMap = { DRAFT:'draft', PENDING_REVIEW:'pending_review', ACTIVE:'open', REJECTED:'rejected', PAUSED:'paused', CLOSED:'closed', EXPIRED:'expired', HIDDEN:'hidden' } as const;
// Java UUID values may use a legacy version/variant; require canonical hex syntax.
const companyIdentifier = z.guid();
const rawJob = z.object({ jobPostId: uuid, companyId: companyIdentifier, title: z.string().nullable(), description: z.string().nullish(), requirements: z.string().nullish(), benefits: z.string().nullish(), skillIds: z.array(z.number().int().positive()), status: z.enum(backendStatuses), isDeleted: z.boolean(), createdAt: instant, updatedAt: instant.nullish(), location: z.string().nullish(), salaryMin: z.number().nonnegative().nullish(), salaryMax: z.number().nonnegative().nullish(), salaryCurrency: z.enum(['VND','USD']).nullish(), isSalaryNegotiable: z.boolean().nullish(), experienceLevel: z.enum(['INTERN','FRESHER','JUNIOR','MIDDLE','SENIOR','EXPERT']).nullish(), jobType: z.enum(['FULL_TIME','PART_TIME','CONTRACT','INTERNSHIP','FREELANCE']).nullish(), headCount: z.number().int().positive().nullish(), deadline: instant.nullish(), moderationNote: z.string().nullish(), reviewedAt: instant.nullish(), viewCount: z.number().int().nonnegative().nullish(), applicationCount: z.number().int().nonnegative().nullish(), hiddenReason: z.string().nullish(), deleteReason: z.string().nullish() });
const historyRow = z.object({ id: uuid, jobPostId: uuid, actorId: uuid, action: z.enum(['APPROVE','REJECT','HIDE','UNHIDE','SOFT_DELETE']), reason: z.string().nullish(), createdAt: instant });
const filter = z.object({ ...paging, includeDeleted: z.enum(['true','false']).optional().transform(value => value === 'true'), q: z.string().trim().max(100).optional(), companyId: companyIdentifier.optional(), status: z.enum(jobStatuses).optional(), sort: z.enum(['newest','oldest']).default('newest') }).strict();
function serviceData<T extends z.ZodType>(schema: T, body: unknown): z.output<T> { const envelope = z.object({ code: z.literal(200), message: z.string(), data: z.unknown() }).parse(body); return schema.parse(envelope.data); }
export function mapAdminJob(raw: z.infer<typeof rawJob>, companies: Map<string,string>, skills: Map<number,string>, history?: z.infer<typeof historyRow>[]) {
  const status = stateMap[raw.status];
  const availableActions = raw.isDeleted ? [] : [ ...(raw.status === 'PENDING_REVIEW' ? ['approve','reject'] : []), ...(raw.status !== 'HIDDEN' ? ['hide','lock'] : ['unhide']), 'delete' ];
  return managedJobSchema.parse({ id: raw.jobPostId, title: raw.title?.trim() || 'Chưa có tiêu đề', company: { id: raw.companyId, name: companies.get(raw.companyId) ?? raw.companyId }, location: { city: raw.location || 'Chưa cập nhật địa điểm' }, status,
    stats: raw.viewCount == null && raw.applicationCount == null ? undefined : { viewCount: raw.viewCount ?? undefined, applicationCount: raw.applicationCount ?? undefined },
    description: raw.description ?? '', requirements: raw.requirements ?? '', benefits: raw.benefits ?? undefined,
    workType: raw.jobType?.toLowerCase(), level: raw.experienceLevel?.toLowerCase(),
    salary: raw.salaryCurrency ? { currency: raw.salaryCurrency, min: raw.salaryMin ?? undefined, max: raw.salaryMax ?? undefined, negotiable: raw.isSalaryNegotiable ?? false } : undefined,
    headcount: raw.headCount ?? undefined, createdAt: new Date(raw.createdAt).toISOString(), updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : undefined,
    applicationDeadline: raw.deadline?.slice(0,10), skills: raw.skillIds.map(id => skills.get(id) ?? String(id)), isDeleted: raw.isDeleted, availableActions,
    moderation: { status: raw.status === 'PENDING_REVIEW' ? 'pending' : raw.status === 'REJECTED' ? 'rejected' : raw.reviewedAt ? 'approved' : 'none', reason: raw.deleteReason ?? raw.hiddenReason ?? raw.moderationNote ?? undefined, reviewedAt: raw.reviewedAt ?? undefined },
    history: history?.map(item => ({ action: item.action === 'SOFT_DELETE' ? 'delete' : item.action.toLowerCase(), at: new Date(item.createdAt).toISOString(), reason: item.reason ?? undefined, actorName: item.actorId })),
  });
}
export function isAdminJobsRequest(request: Request) { return route.test(new URL(request.url).pathname); }
export async function handleAdminJobsService(request: Request, base: string): Promise<Response> {
  try {
    const url = new URL(request.url), match = route.exec(url.pathname);
    if (!match) return moderationError(404);
    const [, jobId, requestedAction] = match;
    const action = requestedAction === 'restore' ? 'unhide' : requestedAction;
    if (jobId && !uuid.safeParse(jobId).success) return moderationError(422);
    if (request.method !== (action ? 'POST' : 'GET')) return moderationError(405);
    const call = await moderationContext(request, base);
    if ([...url.searchParams.keys()].some(key => url.searchParams.getAll(key).length > 1)) return moderationError(422);
    async function dictionaries(rows: z.infer<typeof rawJob>[]) {
      const companies = new Map<string,string>(), skills = new Map<number,string>();
      const wanted = new Set(rows.map(r=>r.companyId));
      for (let p=0; wanted.size && p<100; p++) {
        const data = serviceData(z.object({ content: z.array(z.object({ id: uuid, name: z.string() })), totalPages: z.number().int().nonnegative() }), await call(`admin/companies?page=${p}&size=100`));
        data.content.forEach(c=>{ companies.set(c.id,c.name); wanted.delete(c.id); });
        if (p+1>=data.totalPages) break;
      }
      const wantedSkills = new Set(rows.flatMap(row => row.skillIds));
      if (wantedSkills.size) {
        const skill = z.object({ skillId: z.number().int().positive(), skillName: z.string() });
        for (let page = 0; page < 100; page++) {
          const data = serviceData(z.union([z.array(skill), backendPage(skill)]), await call(`skills?page=${page}&size=100`));
          const items = Array.isArray(data) ? data : data.items;
          items.forEach(item => { skills.set(item.skillId, item.skillName); wantedSkills.delete(item.skillId); });
          if (Array.isArray(data) || !wantedSkills.size || page + 1 >= data.totalPages) break;
          if (page === 99) throw moderationError(503);
        }
      }
      return {companies,skills};
    }
    async function history(id: string) {
      const rows: z.infer<typeof historyRow>[] = [];
      for (let page=0; page<100; page++) {
        const data = serviceData(backendPage(historyRow), await call(`admin/jobs/${id}/history?page=${page}&size=100`));
        if (data.items.some(row=>row.jobPostId!==id)) throw moderationError(503);
        rows.push(...data.items);
        if (page+1>=data.totalPages) return rows;
      }
      throw moderationError(503);
    }
    if (!jobId) {
      const q = filter.safeParse(Object.fromEntries(url.searchParams));
      if (!q.success) return moderationError(422);
      const query = new URLSearchParams({ page:String(q.data.page-1), size:String(q.data.pageSize), sort:`createdAt,${q.data.sort==='oldest'?'asc':'desc'}` });
      if (q.data.includeDeleted) query.set('includeDeleted', 'true');
      if (q.data.q) query.set('q',q.data.q);
      if (q.data.companyId) query.set('companyId',q.data.companyId);
      if (q.data.status) query.set('status',q.data.status==='open'?'ACTIVE':q.data.status==='locked'?'HIDDEN':q.data.status.toUpperCase());
      const data = serviceData(backendPage(rawJob), await call(`admin/jobs?${query}`));
      if (!q.data.includeDeleted && data.items.some(row=>row.isDeleted)) return moderationError(503);
      const dict = await dictionaries(data.items);
      return reply(adminJobPageSchema.parse({ items:data.items.map(row=>mapAdminJob(row,dict.companies,dict.skills)),meta:pageMeta(data) }));
    }
    if (url.search) return moderationError(422);
    if (!action) {
      const row = serviceData(rawJob,await call(`admin/jobs/${jobId}`));
      if (row.jobPostId!==jobId) return moderationError(503);
      const [dict, logs] = await Promise.all([dictionaries([row]),history(jobId)]);
      return reply(mapAdminJob(row,dict.companies,dict.skills,logs));
    }
    const body = (action==='approve' ? z.object({note:z.string().trim().max(500).optional()}) : action==='unhide' ? z.object({note:moderationReason}) : z.object({reason:moderationReason})).strict().safeParse(await request.json().catch(()=>null));
    if (!body.success) return moderationError(422);
    return await exclusiveWrite(`${base}/jobs/${jobId}`,async()=>{
      const reason='reason' in body.data?body.data.reason:body.data.note;
      const backendAction=action==='lock'?'hide':action;
      const row=serviceData(rawJob,await call(`admin/jobs/${jobId}/${backendAction}`,action==='soft-delete'?'POST':'PATCH',{reason}));
      if (row.jobPostId!==jobId) return moderationError(503);
      if (action==='soft-delete') return row.isDeleted ? new Response(null,{status:204}) : moderationError(503);
      if (row.isDeleted || row.status !== (action === 'approve' ? 'ACTIVE' : action === 'reject' ? 'REJECTED' : action === 'unhide' ? 'PAUSED' : 'HIDDEN')) return moderationError(503);
      const [dict,logs]=await Promise.all([dictionaries([row]),history(jobId)]);
      return reply(mapAdminJob(row,dict.companies,dict.skills,logs));
    });
  } catch(error) { return finishError(error); }
}
