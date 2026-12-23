import { useRef, useState } from 'react';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import { PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, TextAreaField } from '@/shared/ui/primitives';
import { toast } from '@/shared/ui/toasts';
import { saveAgentStageReview, type AgentStageReviewView } from './agent-command-api';

export function hasUnansweredQuestions(review?: AgentStageReviewView | null) {
  return review?.questions.some((question, index) => question.blocking && !review.answers[index]?.trim()) ?? false;
}

export function AgentStageReview({ runId, resultId, review, canEdit, onSaved, onRevise }: {
  runId: string; resultId: string; review: AgentStageReviewView; canEdit: boolean;
  onSaved: (review: AgentStageReviewView) => void; onRevise?: (review: AgentStageReviewView) => void;
}) {
  const { http } = useSession();
  const { t } = useGlobalization();
  const [answers, setAnswers] = useState(() => review.questions.map((_, index) => review.answers[index] ?? ''));
  const [feedback, setFeedback] = useState(review.feedback ?? '');
  const [failure, setFailure] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const dirty = feedback !== (review.feedback ?? '') || answers.some((answer, index) => answer !== (review.answers[index] ?? ''));

  async function save(reportSuccess: boolean) {
    if (!canEdit || saving.current) return;
    saving.current = true;
    setPending(true);
    setFailure(undefined);
    try {
      const saved = await saveAgentStageReview(http, { runId, resultId, previousReviewId: review.reviewId, answers, feedback });
      onSaved(saved);
      if (reportSuccess) toast.success(t('Common.Saved'));
      return saved;
    } catch (error) { setFailure(error); }
    finally { saving.current = false; setPending(false); }
  }

  async function requestRevision() {
    if (dirty || saving.current || !onRevise) return;
    const snapshot = review.reviewId === '0' ? await save(false) : review;
    if (snapshot) onRevise(snapshot);
  }

  return <PageGroup title={t('Agent.StageReview.OpenQuestions')}>
    {!review.questions.length && <p className="text-sm">{t('Agent.StageReview.NoQuestions')}</p>}
    {review.questions.map((question, index) => <div key={index} className="grid gap-1">
      <TextAreaField label={question.question} value={answers[index] ?? ''} maxLength={500} rows={2}
        readOnly={!canEdit || pending} onChange={answer => setAnswers(previous => previous.map((value, current) =>
          current === index ? answer : value))} />
      {question.blocking && <p className="text-sm" role="status">{t(review.answers[index]?.trim()
        ? 'Agent.StageReview.AnswerSaved' : 'Agent.StageReview.Blocking')}</p>}
    </div>)}
    <TextAreaField label={t('Agent.StageReview.Feedback')} value={feedback} maxLength={4000} rows={3}
      readOnly={!canEdit || pending} onChange={setFeedback} />
    {failure != null && <StatusPanel kind="error" error={failure} />}
    {canEdit && <div className="flex flex-wrap gap-2">
      <Button disabled={!dirty || pending} onClick={() => void save(true)}>{t('Agent.StageReview.Save')}</Button>
      {onRevise && <Button disabled={dirty || pending} onClick={() => void requestRevision()}>
        {t('Agent.StageReview.RequestRevision')}
      </Button>}
    </div>}
  </PageGroup>;
}
