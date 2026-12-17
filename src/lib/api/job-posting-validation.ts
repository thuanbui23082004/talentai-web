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
