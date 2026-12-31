import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '@/app/session';
import { useFormStateService } from '@/shared/forms';
import { useGlobalization } from '@/shared/globalization';
import { DataTable } from '@/shared/ui/data-table';
import { useDialogManager } from '@/shared/ui/dialog-manager';
import { PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, TextAreaField } from '@/shared/ui/primitives';
import { toast } from '@/shared/ui/toasts';
import { saveAgentCodingStageReview, type AgentCodingStageReviewView } from './agent-command-api';

export function hasUnansweredQuestions(review?: AgentCodingStageReviewView | null) {
  return review?.questions.some((question, index) => question.blocking && !review.answers[index]?.trim()) ?? false;
}

export function AgentStageReview({ runId, resultId, review, canEdit, testingFindings, approvalSlot, onBlocked, onSaved, onRevise }: {
  runId: string; resultId: string; review: AgentCodingStageReviewView; canEdit: boolean;
  approvalSlot?: HTMLElement | null;
  testingFindings?: string;
  onBlocked: (runId: string, blocked: boolean) => void;
  onSaved: (review: AgentCodingStageReviewView) => void; onRevise?: (review: AgentCodingStageReviewView) => void;
}) {
  const { http } = useSession();
  const { register } = useFormStateService();
  const { t, date } = useGlobalization();
  const confirm = useDialogManager();
  const [draft, setDraft] = useState<{ base: AgentCodingStageReviewView; answers: string[]; feedback: string }>();
  const [failure, setFailure] = useState<unknown>();
  const [pending, setPending] = useState(false);
  const guardId = useRef(Symbol('agent-stage-review'));
  const status = useRef({ dirty: false, pending: false });
  const base = draft?.base ?? review;
  const answers = draft?.answers ?? review.questions.map((_, index) => review.answers[index] ?? '');
  const feedback = draft?.feedback ?? review.feedback ?? '';
  const answersDirty = answers.some((answer, index) => answer !== (base.answers[index] ?? ''));
  const feedbackDirty = feedback !== (base.feedback ?? '');
  const conflict = base.reviewId !== review.reviewId;

  const dirty = answersDirty || feedbackDirty;
  const blocked = dirty || pending;
  status.current.dirty = dirty;
  useEffect(() => register(guardId.current, () => status.current), [register]);

  useEffect(() => {
    onBlocked(runId, blocked);
    return () => onBlocked(runId, false);
  }, [blocked, onBlocked, runId]);

  function edit(source: AgentCodingStageReviewView, values: string[], text: string) {
    const changed = values.some((value, index) => value !== (source.answers[index] ?? '')) ||
      text !== (source.feedback ?? '');
    setDraft(changed ? { base: source, answers: values, feedback: text } : undefined);
  }

  function keepEdits() {
    const values = answers.map((answer, index) =>
      answer === (base.answers[index] ?? '') ? review.answers[index] ?? '' : answer);
    edit(review, values, feedbackDirty ? feedback : review.feedback ?? '');
    setFailure(undefined);
  }

  async function discardEdits() {
    if (!await confirm({ message: t('Common.Unsaved'), accept: t('Common.Discard'), reject: t('Common.Continue') })) return;
    setDraft(undefined);
    setFailure(undefined);
  }

  async function save(section: 'answers' | 'feedback' | 'revision' | 'approve') {
    if (!canEdit || status.current.pending || conflict) return;
    if (section === 'approve' && (blocked || review.approved || hasUnansweredQuestions(review))) return;
    status.current.pending = true;
    setPending(true);
    setFailure(undefined);
    try {
      const saved = await saveAgentCodingStageReview(http, {
        runId, resultId, previousReviewId: base.reviewId,
        decision: section === 'approve' ? 'Approved' : section === 'revision' ? 'RevisionRequested' : 'Draft',
        answers: section === 'answers' ? answers : base.questions.map((_, index) => base.answers[index] ?? ''),
        feedback: section === 'feedback' ? feedback : base.feedback ?? '',
      });
      onSaved(saved);
      edit(saved, answers, feedback);
      if (section !== 'revision') toast.success(t('Common.Saved'));
      return saved;
    } catch (error) { setFailure(error); }
    finally { status.current.pending = false; setPending(false); }
  }

  async function requestRevision() {
    if (dirty || status.current.pending || !onRevise) return;
    const snapshot = review.decision !== 'RevisionRequested' ? await save('revision') : review;
    if (snapshot) onRevise(snapshot);
  }

  return <div className="grid min-w-0 gap-3">
    {review.reviewedBy != null && review.reviewedAtUtc && <p className="text-sm">
      {t('Agent.StageReview.ReviewedBy', { user: String(review.reviewedBy), date: date(review.reviewedAtUtc) })}
    </p>}
    {conflict && !pending && <div className="grid gap-2">
      <p role="alert">{t('Agent.StageReview.Conflict')}</p>
      <div className="flex flex-wrap gap-2">
        {canEdit && <Button onClick={keepEdits}>{t('Agent.StageReview.KeepEdits')}</Button>}
        <Button onClick={() => void discardEdits()}>{t('Common.Discard')}</Button>
      </div>
    </div>}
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
                  readOnly={!canEdit || pending} onChange={answer =>
                    edit(base, answers.map((value, index) => index === row.index ? answer : value), feedback)} />
                {conflict && <p className="whitespace-pre-wrap break-words text-sm">
                  {t('Agent.StageReview.Latest', { value: review.answers[row.index] ?? '' })}
                </p>}
              </div> },
            { key: 'status', title: t('Common.Status'), width: '20%', render: row => <div role="status">
              {t(review.answers[row.index]?.trim() ? 'Agent.StageReview.AnswerSaved' :
                row.blocking ? 'Agent.StageReview.Blocking' : 'Agent.StageReview.Unanswered')}
              {answers[row.index] !== (base.answers[row.index] ?? '') &&
                <div className="text-muted-foreground">{t('Agent.StageReview.Unsaved')}</div>}
            </div> },
          ]} />
        {canEdit && <div>
          <Button disabled={!answersDirty || pending || conflict} onClick={() => void save('answers')}>
            {t('Agent.StageReview.SaveAnswers')}
          </Button>
        </div>}
      </div> : <p className="text-sm">{t('Agent.StageReview.NoQuestions')}</p>}
    </PageGroup>
    <PageGroup title={t('Agent.StageReview.Feedback')}>
      <div className="grid gap-2">
        <TextAreaField label={t('Agent.StageReview.Feedback')} hideLabel value={feedback} maxLength={4000} rows={3}
          readOnly={!canEdit || pending} onChange={text => edit(base, answers, text)} />
        {conflict && <p className="whitespace-pre-wrap break-words text-sm">
          {t('Agent.StageReview.Latest', { value: review.feedback ?? '' })}
        </p>}
        {canEdit && <div className="flex flex-wrap gap-2">
          {testingFindings && <Button disabled={pending || conflict || feedback.includes(testingFindings) ||
            (feedback + '\n' + testingFindings).trim().length > 4000}
            onClick={() => edit(base, answers, (feedback + '\n' + testingFindings).trim())}>
            {t('Agent.Task.UseFindings')}
          </Button>}
          <Button disabled={!feedbackDirty || pending || conflict} onClick={() => void save('feedback')}>
            {t('Agent.StageReview.Save')}
          </Button>
          {onRevise && <Button disabled={blocked} onClick={() => void requestRevision()}>
            {t('Agent.StageReview.RequestRevision')}
          </Button>}
        </div>}
      </div>
    </PageGroup>
    {failure != null && <StatusPanel kind="error" error={failure} />}
  </div>;
}
