import { handleBlog } from './blog/service';
import { handleHotJob } from './recruiter/hot-job-service';
import { handleCandidateInterviews, isCandidateInterviewRequest } from './candidate/interview-service';
import { handleRecruiterInterviews, isRecruiterInterviewRequest } from './recruiter/interview-service';
import { handleAdminNotificationCreate } from './admin/notifications-service';
import { handleAdminObservability, isAdminObservabilityRequest } from './admin/observability-service';
import { handleAdminMonitoringService, isAdminMonitoringRequest } from './admin/monitoring-service';
import { handleAdminActiveUsers, isAdminActiveUsersRequest } from './admin/active-users-service';
import { handleAdminStatusBreakdown } from './admin/status-breakdown-service';
import { handleAdminAdministrativeLocations } from './admin/administrative-locations-service';
import { isAdminUsersRequest, handleAdminUsersService } from './admin/users-service';
import { isAdminJobsRequest, handleAdminJobsService } from './admin/jobs-service';
import { NextRequest } from "next/server";
import { handleAdminTaxLookup, isAdminTaxLookupRequest } from "./admin/tax-lookup-service";
import { handleAdminIntegration, handleUnavailableAdmin } from "./admin/integration-service";
import { handleAdminCatalogService, isAdminCatalogServiceRequest } from "./admin/catalog-service";
import { handleAdminOrders, isAdminOrdersRequest } from "./admin/orders-service";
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
import { handleCvEditorRequest, isCvEditorRequest } from "./candidate/cv-editor";
import {
    handleRecruiterJobPostings,
    isRecruiterJobPostingRequest,
} from "./recruiter/job-posting-service";
import { mockJobPostingOptions } from "./recruiter/job-posting-mock";
import { handleApplicationSubmission } from "./candidate/application-submission";
import {
    handleCandidateApplicationTracking,
    handleApplicationWithdrawal,
    isCandidateApplicationTrackingRequest,
} from "./candidate/application-tracking";
import { handleJobApplicants } from "./recruiter/job-applicants-service";
import { handleJobApplicationDetail } from "./recruiter/job-application-detail-service";
import { handleJobApplicantStatus } from "./recruiter/job-applicant-status-service";
import { handleNotifications, isNotificationRequest } from "./notifications/service";
import { handleChat } from "./chat/service";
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
import { handleVnpayReturnWebhook, isVnpayReturnWebhookRequest } from "./recruiter/vnpay-return";

import { handleRecruiterDashboard, isRecruiterDashboardRequest } from './recruiter/dashboard-service';

export async function handleBffRequest(request: Request): Promise<Response> {
    try {
        if (/^\/api\/bff\/(?:admin\/)?blog(?:\/|$)/.test(new URL(request.url).pathname)) {
            const env = getServerEnv();
            const mode = env.BLOG_DATA_MODE ?? env.ADMIN_DATA_MODE ?? env.DATA_MODE;
            return await handleBlog(request, mode === 'real' ? getGatewayApiUrl(env.BACKEND_API_URL) : undefined);
        }
        if (/^\/api\/bff\/conversations(?:\/|$)/.test(new URL(request.url).pathname)) {
            const env = getServerEnv();
            return await handleChat(request, (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === "real"
                ? getGatewayApiUrl(env.BACKEND_API_URL) : undefined);
        }
        if (isCandidateInterviewRequest(request)) {
            const env = getServerEnv();
            return await handleCandidateInterviews(request, (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === 'real' ? getGatewayApiUrl(env.BACKEND_API_URL) : undefined);
        }
        if (isRecruiterInterviewRequest(request)) {
            const env = getServerEnv();
            return await handleRecruiterInterviews(request, (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === 'real' ? getGatewayApiUrl(env.BACKEND_API_URL) : undefined);
        }
        if (isRecruiterDashboardRequest(request)) {
            const env = getServerEnv();
            return handleRecruiterDashboard(request, (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === 'real'
                ? getGatewayApiUrl(env.BACKEND_API_URL) : undefined);
        }
        if (isCvEditorRequest(request)) return await handleCvEditorRequest(request);
        if (new URL(request.url).pathname === "/api/bff/admin/notifications")
            return handleAdminNotificationCreate(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (new URL(request.url).pathname === "/api/bff/cv" && request.method === "POST")
            return handleCvTemplateDraft(request);
        if (isAdminObservabilityRequest(request) && (getServerEnv().ADMIN_DATA_MODE ?? getServerEnv().DATA_MODE) === 'real')
            return handleAdminObservability(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminMonitoringRequest(request) && (getServerEnv().ADMIN_DATA_MODE ?? getServerEnv().DATA_MODE) === 'real')
            return handleAdminMonitoringService(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminActiveUsersRequest(request) && (getServerEnv().ADMIN_DATA_MODE ?? getServerEnv().DATA_MODE) === 'real')
            return handleAdminActiveUsers(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (new URL(request.url).pathname === '/api/bff/admin/stats/breakdown' && (getServerEnv().ADMIN_DATA_MODE ?? getServerEnv().DATA_MODE) === 'real')
            return handleAdminStatusBreakdown(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (new URL(request.url).pathname === '/api/bff/admin/catalog/administrative-locations' && (getServerEnv().ADMIN_CATALOG_DATA_MODE ?? getServerEnv().DATA_MODE) === 'real')
            return handleAdminAdministrativeLocations(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminTaxLookupRequest(request) && (getServerEnv().COMPANY_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminTaxLookup(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminViolationReportRequest(request) && (getServerEnv().COMPANY_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminViolationReports(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminCatalogServiceRequest(request) && (getServerEnv().ADMIN_CATALOG_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminCatalogService(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminJobCategoriesRequest(request) && (getServerEnv().ADMIN_CATALOG_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminJobCategories(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminCompanyVerificationRequest(request) && (getServerEnv().COMPANY_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminCompanyVerification(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminDashboardRequest(request) && (getServerEnv().COMPANY_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleAdminDashboard(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminUsersRequest(request) && (getServerEnv().ADMIN_DATA_MODE ?? getServerEnv().DATA_MODE) === 'real')
            return handleAdminUsersService(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (isAdminJobsRequest(request) && (getServerEnv().ADMIN_DATA_MODE ?? getServerEnv().DATA_MODE) === 'real')
            return handleAdminJobsService(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        const adminPath = new URL(request.url).pathname.replace(
            "/api/bff/",
            "",
        );
        if (adminPath === "admin/integration") return handleAdminIntegration(request);
        if (isAdminOrdersRequest(request)) return handleAdminOrders(request, getGatewayApiUrl(getServerEnv().BACKEND_API_URL));
        if (adminPath.startsWith("admin/") && (getServerEnv().ADMIN_DATA_MODE ?? getServerEnv().DATA_MODE) === "real")
            return handleUnavailableAdmin(request);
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
        if (isVnpayReturnWebhookRequest(request))
            return handleVnpayReturnWebhook(request, (env.SUBSCRIPTION_DATA_MODE ?? env.DATA_MODE) === 'real' ? env.BACKEND_API_URL : undefined);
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
        const withdrawal = new URL(request.url).pathname.match(/^\/api\/bff\/applications\/([^/]+)\/withdraw$/);
        if (withdrawal && (env.APPLICATION_DATA_MODE ?? env.DATA_MODE) === "real")
            return handleApplicationWithdrawal(request, withdrawal[1], gatewayApiUrl);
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
        const hotJobMatch = /^\/api\/bff\/recruiter\/jobs\/([^/]+)\/hot$/.exec(new URL(request.url).pathname);
        if (hotJobMatch) return await handleHotJob(request, hotJobMatch[1], (env.JOB_DATA_MODE ?? env.DATA_MODE) === 'real' ? gatewayApiUrl : undefined);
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
