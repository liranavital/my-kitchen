import { Component, type ReactNode } from 'react';
import { sceneUrl } from '../lib/art';

/** תקלה בקוד של מסך אחד לא משאירה דף ריק: יש הסבר רגוע ודרך חזרה לספר */
export default class Rescue extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError = () => ({ broken: true });

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="app">
        <div className="empty-page" role="alert">
          {/* תמונה שלא נטענת פשוט לא מופיעה. היא לא יכולה להפיל את המסך הזה */}
          <img src={sceneUrl('notebook')} alt="" />
          <h1>משהו השתבש לי</h1>
          <p>המתכונים שלך שמורים. צריך רק לפתוח את הספר מחדש.</p>
          <button
            className="btn btn-primary btn-xl"
            onClick={() => {
              location.hash = '/';
              location.reload();
            }}
          >
            לפתוח את הספר
          </button>
        </div>
      </main>
    );
  }
}
