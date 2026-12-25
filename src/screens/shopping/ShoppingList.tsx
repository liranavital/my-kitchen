import { useState } from 'react';
import { groupByAisle, itemLabel, shoppingShareText } from '../../lib/shopping';
import { whatsappUrl } from '../../lib/share';
import { navigate } from '../../hooks/useHashRoute';
import KitchenHeader from '../../components/KitchenHeader';
import type { ShoppingApi } from '../../hooks/useShoppingList';
import WhatsAppIcon from '../../components/WhatsAppIcon';
import { categoryArt } from '../../lib/art';
import './shopping.css';

export default function ShoppingList({ list }: { list: ShoppingApi }) {
  const [text, setText] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const groups = groupByAisle(list.items);
  const left = list.items.filter((i) => !i.checked).length;
  const bought = list.items.length - left;

  return (
    <div className="shopping-page page">
      <KitchenHeader title="קניות" scene={<img src={categoryArt('salads')} alt="" />} sub={left === 1 ? 'נשאר פריט אחד לקנות' : left > 1 ? `נשארו ${left} פריטים לקנות` : 'מה צריך מהסופר?'} />

      <form
        className="add-item"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) list.addText(text.trim());
          setText('');
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="להוסיף משהו? למשל: 2 קרטוני חלב" aria-label="פריט חדש" />
        <button className="btn btn-primary" type="submit" disabled={!text.trim()}>
          הוספה
        </button>
      </form>

      {list.items.length === 0 ? (
        <div className="empty">
          <div className="empty-emoji">🧺</div>
          <p>הרשימה ריקה.</p>
          <p className="hint">בכל מתכון יש כפתור "🛒 לרשימת הקניות" – המצרכים נכנסים לכאן, מסודרים לפי מחלקות בסופר.</p>
          <button className="btn btn-ghost" onClick={() => navigate('/')}>
            לספר המתכונים
          </button>
        </div>
      ) : (
        <>
          <p className="shopping-summary">
            {left === 1 ? (
              <>
                נשאר <strong>פריט אחד</strong>
              </>
            ) : (
              <>
                נשארו <strong>{left}</strong> פריטים
              </>
            )}
            {bought > 0 && ` · ${bought === 1 ? 'פריט אחד' : bought} כבר בסל`}
          </p>
          {groups.map((g) => (
            <section key={g.id} className="aisle">
              <h2>
                {g.emoji} {g.label}
              </h2>
              <ul>
                {g.items.map((i) => (
                  <li key={i.id} className={i.checked ? 'done' : ''}>
                    <label className="shop-item">
                      <input type="checkbox" checked={i.checked} onChange={() => list.toggle(i.id)} />
                      <span className="check" aria-hidden="true" />
                      <span className="shop-text">
                        {itemLabel(i)}
                        {i.from.length > 0 && <small>{i.from.join(' · ')}</small>}
                      </span>
                    </label>
                    <button className="del-btn" onClick={() => list.remove(i.id)} aria-label={`מחיקת ${i.name}`}>
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <div className="shopping-actions">
            <button className="btn btn-whatsapp btn-block" onClick={() => window.open(whatsappUrl(shoppingShareText(list.items)), '_blank', 'noopener')} disabled={left === 0}>
              <WhatsAppIcon /> שליחת הרשימה ב-WhatsApp
            </button>
            {bought > 0 && (
              <button className="btn btn-ghost btn-block" onClick={list.clearChecked}>
                🧹 הסרת מה שכבר קניתי ({bought})
              </button>
            )}
            {confirmClear ? (
              <div className="confirm">
                <p>לנקות את כל הרשימה?</p>
                <div className="confirm-actions">
                  <button
                    className="btn btn-danger"
                    onClick={() => {
                      list.clearAll();
                      setConfirmClear(false);
                    }}
                  >
                    כן, לנקות
                  </button>
                  <button className="btn btn-ghost" onClick={() => setConfirmClear(false)}>
                    ביטול
                  </button>
                </div>
              </div>
            ) : (
              <button className="link-btn" onClick={() => setConfirmClear(true)}>
                ניקוי כל הרשימה
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
