/**
 * Compact "Acuan & Batasan Kurikulum Guru" panel (rule #7).
 *
 * Renders the teacher's curriculum constraints extracted from the uploaded PDF
 * so the learner knows which method and scope the AI will judge them against.
 */

interface CurriculumScopeCardProps {
  scope: string;
}

export function CurriculumScopeCard({ scope }: CurriculumScopeCardProps) {
  if (!scope.trim()) return null;

  return (
    <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1.5">
        Acuan &amp; Batasan Kurikulum Guru
      </p>
      <p className="text-xs leading-relaxed text-stone-600 whitespace-pre-line max-h-40 overflow-y-auto">
        {scope}
      </p>
    </div>
  );
}
