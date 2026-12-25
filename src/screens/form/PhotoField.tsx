import type { CategoryId, RecipeDraft } from '../../types';
import PhotoButton from '../../components/PhotoButton';
import RecipeImage from '../../components/RecipeImage';

/** תמונה אמיתית, או האיור שמתאים לשם */
export default function PhotoField({ draft, onChange }: { draft: RecipeDraft; onChange: (image: string | undefined) => void }) {
  return (
    <div className="photo-field">
      <RecipeImage recipe={{ title: draft.title ?? '', categories: draft.categories as CategoryId[], occasions: draft.occasions, image: draft.image }} />
      <div>
        <PhotoButton className="btn btn-sm" onPick={onChange}>
          {draft.image ? 'להחליף תמונה' : 'להוסיף תמונה'}
        </PhotoButton>
        {draft.image && (
          <button type="button" className="link-btn" onClick={() => onChange(undefined)}>
            להסיר את התמונה
          </button>
        )}
      </div>
    </div>
  );
}
