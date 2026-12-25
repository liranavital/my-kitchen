import type { Recipe } from '../../types';
import Icon from '../../components/Icon';
import { RecipeGrid } from '../../components/RecipeCard';
import { navigate } from '../../hooks/useHashRoute';

export default function SearchResults({ query, results, onToggleFavorite }: { query: string; results: Recipe[]; onToggleFavorite: (r: Recipe) => void }) {
  return (
    <section>
      <h2 className="section-title" role="status">
        {results.length === 0 ? 'לא מצאתי בספר' : results.length === 1 ? 'מצאתי מתכון אחד' : `מצאתי ${results.length} מתכונים`}
      </h2>
      {results.length > 0 ? (
        <RecipeGrid recipes={results} onToggleFavorite={onToggleFavorite} />
      ) : (
        <div className="empty">
          <p>
            אין בספר מתכון עם "{query.trim()}".
            <br />
            אפשר לנסות מילה אחרת, או להוסיף מתכון חדש.
          </p>
          <button className="btn btn-primary" onClick={() => navigate('/add', true)}>
            <Icon name="plus" /> הוספת מתכון
          </button>
        </div>
      )}
    </section>
  );
}
