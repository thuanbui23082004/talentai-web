import type { components } from "./generated/schema";

// Only expose known field names and locally authored messages, never raw upstream values.
const hints = {
    title: "Nhập tiêu đề tin tuyển dụng, tối đa 200 ký tự.",
    categoryId: "Vui lòng chọn lại ngành nghề của tin trong danh sách đang hoạt động.",
    description: "Kiểm tra mô tả công việc, tối đa 50.000 ký tự.",
    requirements: "Kiểm tra yêu cầu công việc, tối đa 50.000 ký tự.",
    benefits: "Quyền lợi tối đa 50.000 ký tự.",
    skillIds: "Chọn lại các kỹ năng trong danh sách, tối đa 100 kỹ năng và không trùng nhau.",
    salaryMin: "Nhập đủ mức lương tối thiểu và tối đa hoặc chọn lương thỏa thuận.",
    salaryMax: "Nhập mức lương tối đa lớn hơn hoặc bằng mức tối thiểu, hoặc chọn lương thỏa thuận.",
    salaryCurrency: "Kiểm tra lại đơn vị tiền tệ.",
    isSalaryNegotiable: "Kiểm tra lựa chọn lương thỏa thuận.",
    workplace: "Chọn lại tỉnh/thành phố và phường/xã của nơi làm việc.",
    addressLine: "Địa chỉ làm việc tối đa 500 ký tự.",
    experienceLevel: "Chọn kinh nghiệm yêu cầu.",
    jobType: "Chọn loại hình công việc.",
    workMode: "Chọn hình thức làm việc.",
    headCount: "Số lượng tuyển phải là số nguyên dương.",
    deadline: "Chọn hạn nộp hồ sơ chưa hết hạn trước khi đăng tin.",
    version: "Tải lại tin để cập nhật phiên bản mới nhất.",
};

export function postingFieldErrors(fields: string[]) {
    const keys = fields.map(field => {
        const key = field.split(/[.\[]/, 1)[0];
        if (key === "locations" || key === "location") return "workplace";
        if (key === "salaryRangeValid") return "salaryMax";
        if (key === "skillSelectionUnique") return "skillIds";
        return key;
    });
    return [...new Set(keys)].filter((key): key is keyof typeof hints => Object.hasOwn(hints, key))
        .map(field => ({ field, code: "VALIDATION_FAILED", message: hints[field] }));
}

type Posting = components["schemas"]["JobPostingRecord"];
type Field = keyof typeof hints;
const labels: Record<Field, string> = {
    title: "Tiêu đề tin", description: "Mô tả công việc", requirements: "Yêu cầu công việc",
    benefits: "Quyền lợi", categoryId: "Ngành nghề của tin", skillIds: "Kỹ năng",
    salaryMin: "Lương tối thiểu", salaryMax: "Lương tối đa", salaryCurrency: "Đơn vị tiền tệ",
    isSalaryNegotiable: "Lương thỏa thuận", workplace: "Địa điểm làm việc", addressLine: "Địa chỉ cụ thể",
    experienceLevel: "Kinh nghiệm", jobType: "Loại hình công việc", workMode: "Hình thức làm việc",
    headCount: "Số lượng tuyển", deadline: "Hạn nộp hồ sơ", version: "Phiên bản tin",
};

// Drafts may be incomplete. Match JobPostService.validatePublish against the saved record,
// before the display model substitutes defaults such as a headcount of one.
export function publishIssues(posting: Posting | undefined, now: number, serverFields: string[] = []) {
    const issues = new Map<Field, string>();
    if (posting) {
        if (!posting.title?.trim()) issues.set("title", "Chưa nhập tiêu đề tin.");
        if (!posting.description?.trim()) issues.set("description", "Chưa nhập mô tả công việc.");
        if (!posting.requirements?.trim()) issues.set("requirements", "Chưa nhập yêu cầu công việc.");
        if (!posting.categoryId) issues.set("categoryId", "Chưa chọn ngành nghề.");
        if (!posting.location?.trim() && !posting.locations?.length) issues.set("workplace", "Chưa chọn địa điểm làm việc.");
        if (!posting.jobType) issues.set("jobType", "Chưa chọn loại hình công việc.");
        if (!posting.workMode) issues.set("workMode", "Chưa chọn hình thức làm việc.");
        if (!posting.experienceLevel) issues.set("experienceLevel", "Chưa chọn mức kinh nghiệm.");
        if (!posting.headCount || posting.headCount < 1) issues.set("headCount", "Nhập số lượng tuyển ít nhất là 1.");
        if (!posting.deadline) issues.set("deadline", "Chưa chọn hạn nộp hồ sơ.");
        else if (!(Date.parse(posting.deadline) > now)) issues.set("deadline", "Hạn nộp đã qua. Hãy chọn ngày mới.");
        if (!posting.isSalaryNegotiable) {
            if (posting.salaryMin == null) issues.set("salaryMin", "Nhập mức lương tối thiểu hoặc chọn Thỏa thuận.");
            if (posting.salaryMax == null) issues.set("salaryMax", "Nhập mức lương tối đa hoặc chọn Thỏa thuận.");
        }
    }
    for (const { field, message } of postingFieldErrors(serverFields)) {
        if (!issues.has(field)) issues.set(field, message);
    }
    return Array.from(issues, ([field, message]) => ({ field, label: labels[field], message }));
}
