import Icon from './Icon';

/** שדה חיפוש גדול. בלי "חפש": התוצאות מתעדכנות תוך כדי כתיבה */
export default function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <form
      className="search-box"
      role="search"
      onSubmit={(e) => {
        // Enter רק סוגר את המקלדת, כדי לראות את התוצאות
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
      }}
    >
      <Icon name="search" size={26} />
      <input type="search" enterKeyHint="search" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && (
        <button type="button" onClick={() => onChange('')}>
          ניקוי
        </button>
      )}
    </form>
  );
}
