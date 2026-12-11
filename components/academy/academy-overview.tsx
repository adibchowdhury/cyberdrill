import { RoleSwitch } from "@/components/academy/role-switch";
import { StageRoadmap } from "@/components/academy/stage-roadmap";
import { PageContainer } from "@/components/layout/page-container";
import { academy } from "@/lib/academy/data";
import { parseAcademyRole } from "@/lib/academy/role";

export async function AcademyOverview({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
  const role = parseAcademyRole((await searchParams).role);

  return (
    <PageContainer className="py-8">
      <div className="max-w-[760px]">
        <h1 className="text-[28px] leading-tight font-bold">{academy.title}</h1>
        <p className="mt-3 max-w-3xl text-base leading-7 text-muted">{academy.summary}</p>
        <div className="mt-6">
          <RoleSwitch role={role} />
        </div>
        <StageRoadmap role={role} />
      </div>
    </PageContainer>
  );
}
