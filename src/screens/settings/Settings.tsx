import type { Recipe } from '../../types';
import BackHeader from '../../components/BackHeader';
import type { BookApi } from '../../hooks/useRecipes';
import CopyPanel from './CopyPanel';
import DeletedPanel from './DeletedPanel';
import InstallPanel from './InstallPanel';
import TextSizeChoice from './TextSizeChoice';
import './settings.css';

interface Props {
  recipes: Recipe[];
  damaged: number;
  onMerge: BookApi['merge'];
  onRestore: BookApi['restore'];
  onReplayWelcome: () => void;
}

export default function Settings({ recipes, damaged, onMerge, onRestore, onReplayWelcome }: Props) {
  return (
    <div className="page settings">
      <BackHeader title="הגדרות" />
      <section className="panel">
        <TextSizeChoice title="גודל האותיות" />
      </section>
      <CopyPanel recipes={recipes} damaged={damaged} onMerge={onMerge} />
      <DeletedPanel recipes={recipes} onRestore={onRestore} />
      <InstallPanel recipes={recipes} />
      <button className="link-btn settings-welcome" onClick={onReplayWelcome}>
        לראות שוב את ברוכים הבאים
      </button>
    </div>
  );
}
