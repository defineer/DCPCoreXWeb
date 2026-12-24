import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import { DataTable } from '@/shared/ui/data-table';
import { PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, TextAreaField } from '@/shared/ui/primitives';
import { toast } from '@/shared/ui/toasts';
import { saveAgentStageReview, type AgentStageReviewView } from './agent-command-api';

export function hasUnansweredQuestions(review?: AgentStageReviewView | null) {
  return review?.questions.some((question, index) => question.blocking && !review.answers[index]?.trim()) ?? false;
}

export function AgentStageReview({ runId, resultId, review, canEdit, approvalSlot, onBlocked, onSaved, onRevise }: {
  runId: string; resultId: string; review: AgentStageReviewView; canEdit: boolean;
  approvalSlot?: HTMLElement | null;
  onBlocked: (runId: string, blocked: boolean) => void;
  onSaved: (review: AgentStageReviewView) => void; onRevise?: (review: AgentStageReviewView) => void;
}) {
  const { http } = useSession();
  const { t } = useGlobalization();
  const [answerEdits, setAnswerEdits] = useState<Record<number, string>>({});
  const [feedbackEdit, setFeedbackEdit] = useState<string>();
  const [failure, setFailure] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const answers = review.questions.map((_, index) => answerEdits[index] ?? review.answers[index] ?? '');
  const feedback = feedbackEdit ?? review.feedback ?? '';
  const answersDirty = answers.some((answer, index) => answer !== (review.answers[index] ?? ''));
  const feedbackDirty = feedback !== (review.feedback ?? '');

  const blocked = answersDirty || feedbackDirty || pending;
  useEffect(() => {
    onBlocked(runId, blocked);
    return () => onBlocked(runId, false);
  }, [blocked, onBlocked, runId]);

  async function save(section: 'answers' | 'feedback' | 'revision' | 'approve') {
    if (!canEdit || saving.current) return;
    if (section === 'approve' && (blocked || review.approved || hasUnansweredQuestions(review))) return;
    saving.current = true;
    setPending(true);
    setFailure(undefined);
    try {
      const saved = await saveAgentStageReview(http, {
        runId, resultId, previousReviewId: review.reviewId, approve: section === 'approve' || undefined,
        answers: section === 'answers' ? answers : review.questions.map((_, index) => review.answers[index] ?? ''),
        feedback: section === 'feedback' ? feedback : review.feedback ?? '',
      });
      onSaved(saved);
      if (section === 'answers') setAnswerEdits({});
      if (section === 'feedback') setFeedbackEdit(undefined);
      if (section !== 'revision') toast.success(t('Common.Saved'));
      return saved;
    } catch (error) { setFailure(error); }
    finally { saving.current = false; setPending(false); }
  }

  async function requestRevision() {
    if (answersDirty || feedbackDirty || saving.current || !onRevise) return;
    const snapshot = review.reviewId === '0' ? await save('revision') : review;
    if (snapshot) onRevise(snapshot);
  }

  return <div className="grid min-w-0 gap-3">
    {approvalSlot && canEdit && !review.approved && createPortal(
      <Button disabled={blocked || hasUnansweredQuestions(review)} onClick={() => void save('approve')}>
        {t('Agent.StageReview.Approve')}
      </Button>, approvalSlot)}
    <PageGroup title={t('Agent.StageReview.OpenQuestions')}>
      {review.questions.length ? <div className="grid min-w-0 gap-2">
        <DataTable label={t('Agent.StageReview.OpenQuestions')}
          rows={review.questions.map((question, index) => ({ ...question, index }))} rowId={row => row.index}
          columns={[
            { key: 'question', title: t('Agent.StageReview.Question'), width: '40%', render: row => <>
              {row.question}
              {row.blocking && <div className="font-medium">{t('Agent.StageReview.Required')}</div>}
            </> },
            { key: 'answer', title: t('Agent.StageReview.Answer'), width: '40%', render: row =>
              <div className="min-w-28">
                <TextAreaField label={row.question} hideLabel value={answers[row.index]} maxLength={500} rows={2}
                  readOnly={!canEdit || pending} onChange={answer => setAnswerEdits(previous => ({
                    ...previous, [row.index]: answer,
                  }))} />
              </div> },
            { key: 'status', title: t('Common.Status'), width: '20%', render: row => <div role="status">
              {t(review.answers[row.index]?.trim() ? 'Agent.StageReview.AnswerSaved' :
                row.blocking ? 'Agent.StageReview.Blocking' : 'Agent.StageReview.Unanswered')}
              {answers[row.index] !== (review.answers[row.index] ?? '') &&
                <div className="text-muted-foreground">{t('Agent.StageReview.Unsaved')}</div>}
            </div> },
          ]} />
        {canEdit && <div>
          <Button disabled={!answersDirty || pending} onClick={() => void save('answers')}>
            {t('Agent.StageReview.SaveAnswers')}
          </Button>
        </div>}
      </div> : <p className="text-sm">{t('Agent.StageReview.NoQuestions')}</p>}
    </PageGroup>
    <PageGroup title={t('Agent.StageReview.Feedback')}>
      <div className="grid gap-2">
        <TextAreaField label={t('Agent.StageReview.Feedback')} hideLabel value={feedback} maxLength={4000} rows={3}
          readOnly={!canEdit || pending} onChange={setFeedbackEdit} />
        {canEdit && <div className="flex flex-wrap gap-2">
          <Button disabled={!feedbackDirty || pending} onClick={() => void save('feedback')}>{t('Agent.StageReview.Save')}</Button>
          {onRevise && <Button disabled={answersDirty || feedbackDirty || pending} onClick={() => void requestRevision()}>
            {t('Agent.StageReview.RequestRevision')}
          </Button>}
        </div>}
      </div>
    </PageGroup>
    {failure != null && <StatusPanel kind="error" error={failure} />}
  </div>;
}
