import { AIContentStudioModule } from "@/components/modules/AIContentStudioModule";
export default function ClientRequestsPage() {
  return (
    <AIContentStudioModule
      isAdmin={false}
      mode="CONTENT_REQUEST"
      title="Content Requests"
      subtitle="Submit new content & campaign requests directly into your private workspace for the agency team."
    />
  );
}
