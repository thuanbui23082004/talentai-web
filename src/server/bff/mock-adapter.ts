import { handleAdminMockRequest } from './admin/admin-adapter';
import { NextRequest } from 'next/server';
import { handleRecruiterRequest } from './recruiter/adapter';
export { mockProblem } from './recruiter/adapter';
import type { components } from "@/lib/api/generated/schema";
import { searchMockJobs } from "./public/mock-jobs";
import { apiError } from "./responses";
import { handleAuthRequest, isAuthRequest } from "./auth/handler";
import { createMockJobDetails } from "@/mocks/fixtures/job-details";
import { publishedMockJobs } from "./public/mock-published-jobs";
import { mockJobs } from "@/mocks/fixtures/jobs";
import { jobCategories } from "@/mocks/fixtures/job-categories";
import { searchMockCompanies, getMockCompany, getMockCompanyJobs, getMockCompanyCatalogs } from "./public/mock-companies";
import { handleMockApplications } from "./candidate/mock-applications";
import { handleMockSavedJobs } from "./candidate/mock-saved-jobs";
import { handleCurrentSubscription, handleSubscriptionOrder, isSubscriptionOrderRequest } from './recruiter/subscription-checkout';

const mockJobDetails = createMockJobDetails(mockJobs);

export async function handleMockRequest(request: Request, _targetPath?: string): Promise<Response> {
  if (new URL(request.url).pathname === '/api/bff/subscriptions/me') return handleCurrentSubscription(request);
  if (isSubscriptionOrderRequest(request)) return handleSubscriptionOrder(request);
  void _targetPath;
  const targetPath = new URL(request.url).pathname.replace('/api/bff/', '');
  const nextRequest = new NextRequest(request.url, {
    method: request.method,
    headers: request.headers,
    ...(request.method === 'GET' || request.method === 'HEAD' ? {} : { body: request.body }),
  });
  if (targetPath.startsWith('admin/') || request.headers.get('X-TalentAI-Workspace') === 'admin') return handleAdminMockRequest(nextRequest, targetPath);
  if (isAuthRequest(request)) return handleAuthRequest(request);
  if (/^(recruiter\/|catalog\/|analysis-tasks\/|me\/|auth\/change-password)/.test(targetPath) || (targetPath === 'me' && request.method !== 'GET')) {
    return handleRecruiterRequest(nextRequest, targetPath);
  }
  const applications = await handleMockApplications(request);
  if (applications) return applications;
  const savedJobs = await handleMockSavedJobs(request);
  if (savedJobs) return savedJobs;
  const path = new URL(request.url).pathname;
  const detailId = path.match(/^\/api\/bff\/jobs\/([0-9a-f-]{36})$/i)?.[1];
  const companyPath = path.match(/^\/api\/bff\/companies\/([0-9a-f-]{36})(\/jobs)?$/i);
  if (request.method !== "GET" || (!detailId && !companyPath && !["/api/bff/jobs", "/api/bff/jobs/categories", "/api/bff/health", "/api/bff/companies", "/api/bff/companies/catalogs"].includes(path))) {
    return apiError(503, "SERVICE_UNAVAILABLE", "Endpoint chưa có mock. Xem docs/project-status.md.");
  }
  const scenario = request.headers.get("x-mock-scenario");
  await new Promise((resolve) => setTimeout(resolve, scenario === "slow" ? 1500 : 200));
  const errors = {
    error: [500, "INTERNAL_ERROR"], unauthorized: [401, "UNAUTHENTICATED"],
    forbidden: [403, "FORBIDDEN"], conflict: [409, "CONFLICT"], locked: [423, "ACCOUNT_LOCKED"],
  } as const;
  const error = scenario && Object.hasOwn(errors, scenario) ? errors[scenario as keyof typeof errors] : undefined;
  if (error) return apiError(error[0], error[1], "Không thể thực hiện yêu cầu. Vui lòng thử lại.");
  if (path === "/api/bff/jobs/categories") return Response.json(scenario === "empty" ? [] : jobCategories);
  if (path === "/api/bff/companies") return searchMockCompanies(new URL(request.url).searchParams, scenario === "empty");
  if (path === "/api/bff/companies/catalogs") return getMockCompanyCatalogs();
  if (companyPath) return companyPath[2] ? getMockCompanyJobs(companyPath[1], new URL(request.url).searchParams, scenario === "empty") : getMockCompany(companyPath[1], scenario === "empty");
  if (detailId) {
    const job = scenario === "empty" ? undefined : publishedMockJobs().find(item => item.summary.id === detailId)?.detail
      ?? mockJobDetails.find((item) => item.id === detailId && item.status === "open");
    return job ? Response.json(job, { headers: { "Cache-Control": "no-store" } }) : apiError(404, "NOT_FOUND", "Tin tuyển dụng không tồn tại hoặc đã ngừng hiển thị.");
  }
  if (path === "/api/bff/health") {
    const body: components["schemas"]["HealthResponse"] = { status: "ok", version: "mock" };
    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  }
  return searchMockJobs(new URL(request.url).searchParams, scenario === "empty");
}
