import { AnalyticsModule } from "@/components/modules/AnalyticsModule";
import { CompetitorsModule } from "@/components/modules/CompetitorsModule";
export default function ClientAnalyticsPage() {
  return (
    <div className="space-y-10">
      <AnalyticsModule isAdmin={false} />
      <CompetitorsModule isAdmin={false} />
    </div>
  );
}
