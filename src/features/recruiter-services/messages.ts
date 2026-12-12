export const paymentInstructionMessages = {
    methodLabel: "Phương thức thanh toán",
    title: "Hoàn tất thanh toán",
    vnpayTitle: "Thanh toán qua VNPay",
    vietQrTitle: "Thanh toán bằng VietQR",
    scan: "Mở ứng dụng ngân hàng để quét mã QR. Nếu đang dùng điện thoại, bạn có thể lưu ảnh mã QR rồi chọn ảnh trong ứng dụng ngân hàng.",
    verify: "Kiểm tra số tiền, người nhận và giữ nguyên nội dung chuyển khoản. Trang này sẽ tự cập nhật khi hệ thống xác nhận thanh toán.",
    openQr: "Mở mã QR trong tab mới",
    continue: "Tiếp tục thanh toán",
    continueVnpay: "Tiếp tục thanh toán qua VNPay",
    vnpaySyncWarning: "Chưa thể đồng bộ kết quả trực tiếp từ VNPay. Hệ thống đang tiếp tục kiểm tra trạng thái đơn từ máy chủ.",
    reload: "Tải lại chi tiết đơn",
    imageError: "Chưa tải được mã QR. Bạn có thể mở mã trong tab mới hoặc tải lại chi tiết đơn.",
    unavailable: "Chưa có liên kết hoặc mã QR hợp lệ. Hãy tải lại chi tiết đơn; không cần tạo thêm đơn.",
    expires: "Ngày hết hạn thanh toán:",
} as const;

export const recruiterServiceMessages = {
    RecruiterServices: {
        navigation: "Dịch vụ tuyển dụng",
        services: "Dịch vụ",
        pricing: "Bảng giá",
        "payment-history": "Lịch sử thanh toán",
        paymentHistoryTitle: "Lịch sử thanh toán",
        paymentHistorySubtitle:
            "Theo dõi các khoản thanh toán gói dịch vụ của doanh nghiệp.",
        paymentHistoryEmptyTitle: "Chưa có dữ liệu thanh toán",
        paymentHistoryEmptyDescription:
            "Lịch sử giao dịch sẽ hiển thị tại đây khi tính năng thanh toán được kết nối.",
        paymentHistoryExplorePlans: "Xem các gói dịch vụ",
        heroTag: "Giải pháp dành cho nhà tuyển dụng",
        title: "Tuyển đúng người, phát triển đội ngũ",
        subtitle:
            "Kết nối tin tuyển dụng, hồ sơ ứng viên và AI sàng lọc trong một quy trình thống nhất.",
        explorePlans: "Khám phá các gói",
        start: "Bắt đầu tuyển dụng",
        servicesHeading: "Công cụ cho từng bước tuyển dụng",
        servicesSubtitle: "Chọn công cụ phù hợp với nhu cầu của doanh nghiệp.",
        serviceItems: {
            posting: {
                title: "Đăng tin tuyển dụng",
                description:
                    "Tạo và quản lý nội dung tuyển dụng, yêu cầu công việc và các vòng phỏng vấn.",
                action: "Tạo tin tuyển dụng",
            },
            ai: {
                title: "Sàng lọc ứng viên với AI",
                description:
                    "Đối sánh CV với JD, xem điểm phù hợp, kỹ năng khớp và còn thiếu để hỗ trợ lựa chọn.",
                action: "Chọn tin để sàng lọc",
            },
            candidates: {
                title: "Quản lý hồ sơ ứng viên",
                description:
                    "Tìm kiếm, lọc theo kỹ năng, kinh nghiệm, học vấn và xem CV tại một nơi.",
                action: "Xem ứng viên",
            },
            pipeline: {
                title: "Theo dõi quá trình tuyển dụng",
                description:
                    "Quản lý giai đoạn, cập nhật vòng và theo dõi lịch sử xử lý hồ sơ.",
                action: "Mở bảng theo dõi",
            },
            interviews: {
                title: "Quản lý phỏng vấn",
                description:
                    "Sắp xếp lịch, gửi lời mời, điều chỉnh thời gian và ghi nhận kết quả phỏng vấn.",
                action: "Xem lịch phỏng vấn",
            },
            statistics: {
                title: "Thống kê tuyển dụng",
                description:
                    "Theo dõi hồ sơ, kết quả tuyển dụng và tỷ lệ chuyển đổi giữa các vòng.",
                action: "Xem thống kê",
            },
        },
        stepsHeading: "Bắt đầu với ba bước",
        steps: {
            first: "Hoàn thiện thông tin doanh nghiệp",
            second: "Tạo tin và yêu cầu tuyển dụng",
            third: "Sàng lọc, phỏng vấn và lựa chọn ứng viên",
        },
        company: "Thông tin doanh nghiệp",
        pricingTitle: "Chọn gói phù hợp với doanh nghiệp",
        pricingSubtitle:
            "So sánh số lượng tin và lượt đối sánh theo nhu cầu tuyển dụng của bạn.",
        month: "Theo tháng",
        year: "Theo năm",
        cycle: "Kỳ dịch vụ",
        yearSave: "Tiết kiệm 15% khi chọn gói năm",
        free: "Miễn phí",
        perMonth: "/ tháng",
        perYear: "/ năm",
        recommended: "Được đề xuất",
        plans: {
            starter: {
                name: "Khởi đầu",
                description: "Dành cho doanh nghiệp bắt đầu tuyển dụng.",
            },
            growth: {
                name: "Tăng trưởng",
                description: "Dành cho doanh nghiệp tuyển dụng thường xuyên.",
            },
            pro: {
                name: "Chuyên nghiệp",
                description: "Dành cho nhu cầu xử lý nhiều hồ sơ và vị trí.",
            },
        },
        jobs: "{count, number} tin tuyển dụng / tháng",
        analyses: "{count, number} lượt đối sánh AI / tháng",
        benefitPipeline: "Quản lý hồ sơ và tiến trình",
        benefitInterviews: "Lịch và kết quả phỏng vấn",
        benefitStatistics: "Thống kê hiệu quả tuyển dụng",
        viewBenefits: "Xem quyền lợi",
        close: "Đóng chi tiết",
        selectedTitle: "Quyền lợi gói {name}",
        listPrice: "Giá niêm yết",
        cycleSaving: "Ưu đãi kỳ năm",
        offerSaving: "Ưu đãi theo mã",
        total: "Tạm tính",
        useTools: "Khám phá công cụ tuyển dụng",
        compare: "So sánh các gói",
        feature: "Quyền lợi",
        jobsLabel: "Tin tuyển dụng mỗi tháng",
        analysesLabel: "Đối sánh AI mỗi tháng",
        pipelineLabel: "Hồ sơ và tiến trình",
        interviewLabel: "Quản lý phỏng vấn",
        statisticsLabel: "Thống kê tuyển dụng",
        included: "Có",
        faqTitle: "Câu hỏi thường gặp",
        faq: {
            first: {
                question: "Lượt đối sánh AI được dùng để làm gì?",
                answer: "Mỗi lần đối sánh giúp đánh giá mức phù hợp giữa CV và yêu cầu của một tin tuyển dụng. Kết quả có giải thích và kỹ năng khớp hoặc còn thiếu.",
            },
            second: {
                question: "AI có tự động từ chối ứng viên không?",
                answer: "Không. AI chỉ hỗ trợ tham khảo; nhà tuyển dụng quyết định trạng thái và kết quả tuyển dụng.",
            },
            third: {
                question: "Tôi có thể xem các hồ sơ đã nhận ở đâu?",
                answer: "Mở mục Ứng viên để tìm hồ sơ, xem CV, cập nhật giai đoạn và tạo lịch phỏng vấn.",
            },
        },
        aiAdvisory:
            "Kết quả AI chỉ mang tính tham khảo. Nhà tuyển dụng là người quyết định.",
    },
};
