import { Link } from 'react-router';
import './cancelados.css';
import { addDays } from '../../../shared/local-date.js';
import { ChevronMark, InfoMark } from '../../common/brand.js';
import { longDate } from '../appointment/format.js';
import { OverlapSheet, SheetOverlay, TapFailure, TapRefused } from '../appointment/sheets.js';
import { useStatusChange } from '../appointment/use-status-change.js';
import { Failure, Loader, PlaceDot } from './parts.js';
import { canceladosPath } from './rules.js';
import { retryAll, stateOf, useCancelledRows, type Ready } from './use-agenda.js';

/**
 * Cancelados (captures 16 and 34): one day's cancelled appointments, each with "Desfazer", and
 * "‹" and "›" to step one day at a time (AD-022).
 */
export function Cancelados({ ready, day }: { ready: Ready; day: string }) {
  const rows = useCancelledRows(day);
  const reads = [...ready.base.reads, rows];
  const state = stateOf(reads);
  const change = useStatusChange(() => undefined);

  let content;
  if (state !== 'ready' || rows.data === undefined) {
    content =
      state === 'failed' ? (
        <Failure
          onRetry={() => {
            retryAll(reads);
          }}
        />
      ) : (
        <div className="cancelados__loading">
          <Loader />
        </div>
      );
  } else {
    content = (
      <>
        <p className="cancelados__intro">
          Consultas canceladas liberam o horário e saem da agenda. Nada é apagado: você pode
          desfazer.
        </p>
        {rows.data.length === 0 ? (
          <p className="cancelados__empty">Nenhuma consulta cancelada neste dia.</p>
        ) : (
          <ul className="cancelados__rows" aria-label="Cancelados">
            {rows.data.map((appointment) => {
              const workplace = ready.workplaces.get(appointment.workplaceId);
              return (
                <li key={appointment.id} className="cancelados__row">
                  <s className="cancelados__time">{appointment.localStart}</s>
                  <span className="cancelados__who">
                    <span className="cancelados__name">{appointment.patientName}</span>
                    <span className="cancelados__place">
                      <PlaceDot workplace={workplace} />
                      {workplace?.name}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="cancelados__undo"
                    disabled={change.busy}
                    aria-label={`Desfazer o cancelamento de ${appointment.patientName}`}
                    onClick={() => {
                      change.send({
                        id: appointment.id,
                        status: 'scheduled',
                        overlapConfirmed: false,
                      });
                    }}
                  >
                    Desfazer
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {change.failed ? <TapFailure busy={change.busy} onRetry={change.retry} /> : null}
        {change.refused ? <TapRefused /> : null}
        <div className="cancelados__note">
          <InfoMark />
          <p>
            Se o horário já foi ocupado, desfazer mostra o aviso de sobreposição antes de devolver a
            consulta.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <Link className="back" to="/">
        <ChevronMark direction="left" />
        Hoje
      </Link>
      <div className="cancelados__head">
        <div>
          <p className="agenda__line">{longDate(day)}</p>
          <h1 className="agenda__title">Cancelados</h1>
        </div>
        <div className="steps">
          <Link
            className="steps__step"
            to={canceladosPath(addDays(day, -1))}
            aria-label="Cancelados do dia anterior"
          >
            <ChevronMark direction="left" />
          </Link>
          <Link
            className="steps__step"
            to={canceladosPath(addDays(day, 1))}
            aria-label="Cancelados do próximo dia"
          >
            <ChevronMark direction="right" />
          </Link>
        </div>
      </div>
      {content}
      {change.state.name === 'overlap' ? (
        <SheetOverlay>
          <OverlapSheet
            collisions={change.state.collisions}
            workplaces={ready.workplaces}
            busy={change.busy}
            onConfirm={change.confirmOverlap}
            onBack={change.dismiss}
            backLabel="Manter cancelada"
          />
        </SheetOverlay>
      ) : null}
    </>
  );
}
