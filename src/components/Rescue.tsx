import { Component, type ReactNode } from 'react';

/** תקלה בקוד של מסך אחד לא משאירה דף ריק: יש הסבר רגוע ודרך חזרה לספר */
export default class Rescue extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError = () => ({ broken: true });

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="app">
        <div className="empty-page" role="alert">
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
