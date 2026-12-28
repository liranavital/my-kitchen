import { useState } from 'react';
import Icon from '../../components/Icon';
import KitchenHeader from '../../components/KitchenHeader';
import { useToast } from '../../components/Toast';
import WhatsAppIcon from '../../components/WhatsAppIcon';
import Words from '../../components/Words';
import { navigate } from '../../hooks/useHashRoute';
import type { ShoppingApi } from '../../hooks/useShoppingList';
import { sceneUrl } from '../../lib/art';
import { whatsappUrl } from '../../lib/share';
import { groupByAisle, itemLabel, shoppingShareText } from '../../lib/shopping';
import './shopping.css';

/** רשימת הקניות לפי מחלקות בסופר. לחיצה על שורה = כבר בסל */
export default function ShoppingList({ list }: { list: ShoppingApi }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const { items } = list;
  const bought = items.filter((i) => i.checked);
  const left = items.length - bought.length;

  const clear = (removed: typeof items, run: () => void) => {
    run();
    toast(removed.length === 1 ? 'דבר אחד יצא מהרשימה' : `${removed.length} דברים יצאו מהרשימה`, { label: 'להחזיר', onClick: () => list.putBack(removed) });
  };

  return (
    <div className="page">
      <KitchenHeader
        title="קניות"
        sub={left === 1 ? 'נשאר דבר אחד לקנות' : left > 1 ? `נשארו ${left} דברים לקנות` : items.length ? 'הכול כבר בסל' : 'מה צריך מהסופר?'}
        scene={<img src={sceneUrl('basket')} alt="" />}
      />

      <form
        className="shop-add"
        onSubmit={(e) => {
          e.preventDefault();
          const added = text.trim();
          if (!added) return;
          list.addText(added);
          setText('');
          // הפריט נכנס למחלקה שלו, ולפעמים היא מתחת לקצה המסך. בלי מילה זה נראה כאילו כלום לא קרה
          toast(added.length > 30 ? 'נוסף לרשימה' : `${added} ברשימה`);
        }}
      >
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="למשל: חלב" aria-label="מה להוסיף לרשימה?" enterKeyHint="done" />
        <button className="btn btn-primary">
          <Icon name="plus" /> להוסיף
        </button>
      </form>

      {items.length === 0 ? (
        <div className="empty">
          <p>הרשימה ריקה.</p>
          <p>בכל מתכון יש כפתור "לקניות", והמצרכים מגיעים לכאן לבד.</p>
          <button className="btn" onClick={() => navigate('/', true)}>
            לכל המתכונים
          </button>
        </div>
      ) : (
        <>
          {groupByAisle(items).map((aisle) => (
            <section key={aisle.id}>
              <h2 className="section-title">{aisle.label}</h2>
              <ul className="ingredients panel shop-list">
                {aisle.items.map((i) => (
                  <li key={i.id}>
                    <label className="ing">
                      <input type="checkbox" checked={i.checked} onChange={(e) => list.check(i.id, e.target.checked)} />
                      <span className="ing-check" aria-hidden="true" />
                      <span className="ing-text">
                        <Words>{itemLabel(i)}</Words>
                        {i.from.length > 0 && <small>{i.from.join(', ')}</small>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <div className="shop-actions">
            {bought.length > 0 && (
              <button className="btn btn-olive btn-xl" onClick={() => clear(bought, list.clearChecked)}>
                <Icon name="check" /> להוציא את מה שסימנתי
              </button>
            )}
            {left > 0 && (
              <a className="btn btn-whatsapp btn-block" href={whatsappUrl(shoppingShareText(items))} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon /> לשלוח את הרשימה
              </a>
            )}
            <button className="link-btn" onClick={() => clear(items, list.clearAll)}>
              לנקות את כל הרשימה
            </button>
          </div>
        </>
      )}
    </div>
  );
}
