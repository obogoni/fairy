import { Link } from 'react-router';
import { addDays } from '../../../shared/local-date.js';
import { ChevronMark, InfoMark } from '../../common/brand.js';
import { longDate } from '../../common/format.js';
import { Place } from '../../common/place.js';
import { stateOf } from '../../common/reads.js';
import { OverlapSheet, SheetOverlay, TapFailure, TapRefused } from '../../common/sheets.js';
import { AgendaWaiting } from './parts.js';
import { canceladosPath } from './rules.js';
import { useCancelledRows, type Ready } from './use-agenda.js';
import { useStatusChange } from './use-status-change.js';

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
    content = <AgendaWaiting reads={reads} at="cancelados" />;
  } else {
    content = (
      <>
        <p className="text-15 leading-150 text-muted">
          Consultas canceladas liberam o horário e saem da agenda. Nada é apagado: você pode
          desfazer.
        </p>
        {rows.data.length === 0 ? (
          <p className="rounded-20 border-1.5 border-dashed border-border p-4 text-center text-15 text-muted">
            Nenhuma consulta cancelada neste dia.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-label="Cancelados">
            {rows.data.map((appointment) => {
              const workplace = ready.workplaces.get(appointment.workplaceId);
              return (
                <li
                  key={appointment.id}
                  className="flex items-center gap-3 rounded-20 bg-white py-3 pr-3 pl-4"
                >
                  <s className="w-12 shrink-0 text-16 font-bold text-muted">
                    {appointment.localStart}
                  </s>
                  <span className="flex min-w-0 grow flex-col">
                    <span className="text-16 font-bold wrap-anywhere">
                      {appointment.patientName}
                    </span>
                    <span className="flex items-center gap-1.5 text-13 text-muted">
                      <Place workplace={workplace} />
                    </span>
                  </span>
                  <button
                    type="button"
                    className="min-h-11 shrink-0 cursor-pointer rounded-22 border-none bg-mist px-4 font-body text-15 font-bold text-indigo"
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
        <div className="flex gap-3 rounded-24 border-1.5 border-border px-4.5 py-4 text-14 leading-150 text-link">
          <InfoMark className="shrink-0" />
          <p className="text-muted">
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
      <div className="flex items-center justify-between gap-3">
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
