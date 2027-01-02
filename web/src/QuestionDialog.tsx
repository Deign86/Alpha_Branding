import { Button, Dialog } from './controls.tsx';
import type { Question } from './studio.ts';

export function QuestionDialog({ question: { title, message, answers, answer } }: { question: Question }) {
  return (
    <Dialog name={title} className="question" onCancel={() => answer(answers.at(-1) ?? '')}>
      <h2>{title}</h2>
      <p>{message}</p>
      <div className="row tight end">
        {/* Cancel is first to take the focus, so Enter never discards work by accident. */}
        {answers.toReversed().map((each) => <Button key={each} look={each === 'Export ZIP' ? 'primary' : 'secondary'} onClick={() => answer(each)}>{each}</Button>)}
      </div>
    </Dialog>
  );
}
