import { Topbar } from '../../common/topbar.js';

/** The week, a placeholder until Agenda (#8) builds it (AD-006). */
export function SemanaPage() {
  return (
    <div className="page">
      <Topbar always />
      <main className="settings">
        <h1 className="title">Sua semana</h1>
        <p className="lead">Sua agenda aparece aqui em breve.</p>
      </main>
    </div>
  );
}
