import { Suspense } from "react";
import { JobApplicantDetail } from "@/features/applications";
type Props = {
    params: Promise<{ applicationId: string }>;
};
async function CandidateContent({ params }: Props) {
    const { applicationId } = await params;
    return <JobApplicantDetail id={applicationId} />;
}
export default function RecruiterCandidateDetailPage(props: Props) {
    return (
        <Suspense
            fallback={
                <div className="recruiter-route-skeleton" aria-busy="true">
                    <div />
                    <div />
                    <div />
                </div>
            }
        >
            <CandidateContent {...props} />
        </Suspense>
    );
}
