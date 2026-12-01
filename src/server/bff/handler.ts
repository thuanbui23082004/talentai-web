import { NextRequest } from "next/server";
import { handleAdminMockRequest } from "./admin/admin-adapter";
import { getGatewayApiUrl, getServerEnv } from "@/lib/env";
import { handleMockRequest } from "./mock-adapter";
import { proxyRequest } from "./proxy";
import { apiError } from "./responses";
import { handleAuthRequest, isAuthRequest } from "./auth/handler";
import {
    handleCompanyService,
    isPublicCompanyRequest,
} from "./public/company-service";
import {
    handleRecruiterCompany,
    isRecruiterCompanyRequest,
} from "./recruiter/company-service";
import { handleJobService, isPublicJobRequest } from "./public/job-service";
import {
    handleSavedJobs,
    isSavedJobsRequest,
} from "./candidate/saved-jobs-service";
import {
    handleProfileRequest,
    isProfileRequest,
} from "./candidate/profile-service";
import { handleCvsRequest, isCvsRequest } from "./candidate/cv-service";
import { handleCvTemplateDraft } from "./candidate/cv-template-draft";
import {
    handleRecruiterJobPostings,
    isRecruiterJobPostingRequest,
} from "./recruiter/job-posting-service";
import { mockJobPostingOptions } from "./recruiter/job-posting-mock";
import { handleApplicationSubmission } from "./candidate/application-submission";
import {
    handleCandidateApplicationTracking,
    isCandidateApplicationTrackingRequest,
} from "./candidate/application-tracking";
import { handleJobApplicants } from "./recruiter/job-applicants-service";
import { handleJobApplicationDetail } from "./recruiter/job-application-detail-service";
import { handleJobApplicantStatus } from "./recruiter/job-applicant-status-service";
import { handleNotifications, isNotificationRequest } from "./notifications/service";
import { handleMatchingPreview } from "./candidate/matching-preview";
import { handleRecruiterMatching, isRecruiterMatchingRequest } from "./recruiter/matching-results";
import { handleViolationReports, isViolationReportRequest } from "./reports/service";
import { handleAdminViolationReports, isAdminViolationReportRequest } from "./admin/violation-reports-service";
import { handleAdminJobCategories, isAdminJobCategoriesRequest } from "./admin/job-categories-service";
import { handleAdminCompanyVerification, isAdminCompanyVerificationRequest } from "./admin/company-verification-service";
import { handleAdminDashboard, isAdminDashboardRequest } from "./admin/dashboard-service";
import { handleSubscriptionPlans } from "./recruiter/subscription-plans";
import { AuthServiceError } from './auth/service-error';
import { handleCurrentSubscription, handleSubscriptionOrder, isSubscriptionOrderRequest } from "./recruiter/subscription-checkout";

export async function handleBffRequest(request: Request): Promise<Response> {
    try {
        if (new URL(request.url).pathname === "/api/bff/cv" && request.method === "POST")
            return handleCvTemplateDraft(request);
        if (isAdminViolationReportRequest(request) && (getServerEnv().COMPANY_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminViolationReports(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminJobCategoriesRequest(request) && (getServerEnv().ADMIN_CATALOG_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminJobCategories(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminCompanyVerificationRequest(request) && (getServerEnv().COMPANY_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminCompanyVerification(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminDashboardRequest(request) && (getServerEnv().COMPANY_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminDashboard(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        const adminPath = new URL(request.url).pathname.replace(
            "/api/bff/",
            "",
        );
        if (
            (adminPath.startsWith("admin/") ||
                request.headers.get("X-TalentAI-Workspace") === "admin") &&
            getServerEnv().DATA_MODE === "mock" &&
            !isAuthRequest(request)
        ) {
            return await handleAdminMockRequest(
                request instanceof NextRequest
                    ? request
                    : new NextRequest(request.url, {
                          method: request.method,
                          headers: request.headers,
                          body: request.body,
                      }),
                adminPath,
            );
        }
        if (isAuthRequest(request)) return await handleAuthRequest(request);
        const env = getServerEnv();
        const gatewayApiUrl = getGatewayApiUrl(env.BACKEND_API_URL);
        if (isSubscriptionOrderRequest(request))
            return handleSubscriptionOrder(request, (env.SUBSCRIPTION_DATA_MODE ?? env.DATA_MODE) === 'real' ? env.BACKEND_API_URL : undefined);
        if (new URL(request.url).pathname === '/api/bff/subscriptions/me')
            return handleCurrentSubscription(request, (env.SUBSCRIPTION_DATA_MODE ?? env.DATA_MODE) === 'real' ? env.BACKEND_API_URL : undefined);
        if (new URL(request.url).pathname === '/api/bff/plans')
            return handleSubscriptionPlans(request, (env.SUBSCRIPTION_DATA_MODE ?? env.DATA_MODE) === 'real' ? gatewayApiUrl : undefined);
        if (isViolationReportRequest(request))
            return handleViolationReports(request, (env.COMPANY_DATA_MODE ?? env.DATA_MODE) === "real" ? gatewayApiUrl : undefined);
        if (new URL(request.url).pathname === "/api/bff/matching/previews") {
            const matchingMode = env.MATCHING_DATA_MODE ??
                ((env.PROFILE_DATA_MODE ?? env.DATA_MODE) === "real" &&
                (env.JOB_DATA_MODE ?? env.DATA_MODE) === "real" ? "real" : "mock");
            return await handleMatchingPreview(request, matchingMode === "real" ? gatewayApiUrl : undefined);
        }
        if (isRecruiterMatchingRequest(request))
            return await handleRecruiterMatching(request, gatewayApiUrl);
        if (isNotificationRequest(request))
            return await handleNotifications(request, gatewayApiUrl);
        if (isCandidateApplicationTrackingRequest(request)) {
            const baseUrl =
                (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === "real"
                    ? gatewayApiUrl
                    : undefined;
            return await handleCandidateApplicationTracking(
                request,
                baseUrl,
                (env.COMPANY_DATA_MODE ?? env.DATA_MODE) === "real" ? gatewayApiUrl : undefined,
            );
        }
        const applicantStatus = new URL(request.url).pathname.match(
            /^\/api\/bff\/recruiter\/job-applications\/([^/]+)\/status$/,
        );
        if (applicantStatus)
            return await handleJobApplicantStatus(
                request,
                applicantStatus[1],
                (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === "real"
                    ? gatewayApiUrl
                    : undefined,
            );
        const applicantDetail = new URL(request.url).pathname.match(
            /^\/api\/bff\/recruiter\/job-applications\/([^/]+)(?:\/(resume|cv))?$/,
        );
        if (applicantDetail)
            return await handleJobApplicationDetail(
                request,
                applicantDetail[1],
                applicantDetail[2] === "cv"
                    ? "cv"
                    : applicantDetail[2] === "resume"
                      ? "resume"
                      : "detail",
                (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === "real"
                    ? gatewayApiUrl
                    : undefined,
            );
        const applicantsJobId = new URL(request.url).pathname.match(
            /^\/api\/bff\/recruiter\/jobs\/([^/]+)\/applications$/,
        )?.[1];
        if (applicantsJobId)
            return await handleJobApplicants(
                request,
                applicantsJobId,
                (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === "real"
                    ? gatewayApiUrl
                    : undefined,
            );
        if (
            request.method === "POST" &&
            new URL(request.url).pathname === "/api/bff/applications"
        ) {
            return await handleApplicationSubmission(
                request,
                (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === "real"
                    ? gatewayApiUrl
                    : undefined,
            );
        }
        if (isRecruiterJobPostingRequest(request)) {
            if ((env.JOB_DATA_MODE ?? env.DATA_MODE) === "real")
                return await handleRecruiterJobPostings(
                    request,
                    gatewayApiUrl,
                    gatewayApiUrl,
                );
            if (
                new URL(request.url).pathname ===
                "/api/bff/recruiter/jobs/options"
            )
                return await mockJobPostingOptions(request);
            return await handleMockRequest(request);
        }
        if (isCvsRequest(request))
            return await handleCvsRequest(
                request,
                (env.PROFILE_DATA_MODE ?? env.DATA_MODE) === "real"
                    ? gatewayApiUrl
                    : undefined,
            );
        if (isProfileRequest(request)) {
            return await handleProfileRequest(
                request,
                (env.PROFILE_DATA_MODE ?? env.DATA_MODE) === "real"
                    ? gatewayApiUrl
                    : undefined,
            );
        }
        if (
            isSavedJobsRequest(request) &&
            (env.JOB_DATA_MODE ?? env.DATA_MODE) === "real"
        ) {
            return await handleSavedJobs(
                request,
                gatewayApiUrl,
                (env.COMPANY_DATA_MODE ?? env.DATA_MODE) === "real"
                    ? gatewayApiUrl
                    : undefined,
            );
        }
        if (
            isRecruiterCompanyRequest(request) &&
            (env.COMPANY_DATA_MODE ?? env.DATA_MODE) === "real"
        ) {
            return await handleRecruiterCompany(request, gatewayApiUrl);
        }
        if (
            isPublicJobRequest(request) &&
            (env.JOB_DATA_MODE ?? env.DATA_MODE) === "real"
        ) {
            return await handleJobService(
                request,
                gatewayApiUrl,
                (env.COMPANY_DATA_MODE ?? env.DATA_MODE) === "real"
                    ? gatewayApiUrl
                    : undefined,
            );
        }
        if (
            isPublicCompanyRequest(request) &&
            (env.COMPANY_DATA_MODE ?? env.DATA_MODE) === "real"
        ) {
            return await handleCompanyService(request, gatewayApiUrl);
        }
        return env.DATA_MODE === "mock"
            ? await handleMockRequest(request)
            : await proxyRequest(request, gatewayApiUrl);
    } catch (error) {
        if (error instanceof AuthServiceError) {
            const response = apiError(error.status, error.status === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE', 'Dịch vụ xác thực tạm gián đoạn. Vui lòng thử lại sau.');
            response.headers.set('Retry-After', String(error.retryAfter));
            return response;
        }
        console.error("BFF request failed", {
            path: new URL(request.url).pathname,
            method: request.method,
            error,
        });
        return apiError(
            503,
            "SERVICE_UNAVAILABLE",
            "Dịch vụ chưa sẵn sàng. Vui lòng thử lại sau.",
        );
    }
}
