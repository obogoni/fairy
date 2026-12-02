import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { addDays, parseDay, todayIn } from '../../../shared/local-date.js';
import { type Workplace, workplaceColor } from '../../../shared/workplace.js';
import { ChevronMark, PlusMark } from '../../common/brand.js';
import { Topbar } from '../../common/topbar.js';
import './appointment.css';
import { fetchSettings, fetchWorkplaces, SETTINGS_KEY, WORKPLACES_KEY } from '../workplace/api.js';
import { LoadState } from '../workplace/load-state.js';
import { APPOINTMENTS_KEY, fetchDay } from './api.js';
import { dayLabel, longDate, timeRange } from './format.js';

/** Where the day list of `day` lives: `/` for today, `/?dia=AAAA-MM-DD` for any other. */
export function dayHref(day: string, today: string): string {
  return day === today ? '/' : `/?dia=${day}`;
}

/** Today in the tenant's time zone, once the settings are loaded. */
export function useToday(): { today: string | undefined; failed: boolean; retry: () => void } {
  const settings = useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchSettings });
  return {
    today: settings.data === undefined ? undefined : todayIn(settings.data.timeZone),
    failed: settings.isError,
    retry: () => void settings.refetch(),
  };
}

/** The start page until Agenda ships (AD-009): one day's appointments, one day at a time. */
export function DayPage() {
  const [params] = useSearchParams();
  const { today, failed, retry } = useToday();
  if (today === undefined) {
    return <LoadState failed={failed} onRetry={retry} />;
  }
  const day = parseDay(params.get('dia')) ?? today;
  return <DayView day={day} today={today} />;
}

/** The day list itself; the booking form also draws it behind its dialog on the desktop. */
export function DayView({ day, today }: { day: string; today: string }) {
  const workplaces = useQuery({ queryKey: WORKPLACES_KEY, queryFn: fetchWorkplaces });
  const appointments = useQuery({
    queryKey: [...APPOINTMENTS_KEY, day],
    queryFn: () => fetchDay(day),
  });
  const label = dayLabel(day, today);
  const byId = new Map<string, Workplace>((workplaces.data ?? []).map((w) => [w.id, w]));

  let content;
  if (appointments.isError || workplaces.isError) {
    content = (
      <div role="alert" className="day__state stack-16">
        <p>Não foi possível carregar.</p>
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            void appointments.refetch();
            void workplaces.refetch();
          }}
        >
          Tentar de novo
        </button>
      </div>
    );
  } else if (appointments.isPending || workplaces.isPending) {
    content = (
      <p role="status" className="day__state">
        Carregando…
      </p>
    );
  } else if (appointments.data.length === 0) {
    content = (
      <div className="card day__empty">
        <p>Nenhuma consulta neste dia.</p>
        <Link className="day__empty-action" to="/agendar" state={{ fromDay: day }}>
          <PlusMark />
          Agendar
        </Link>
      </div>
    );
  } else {
    content = (
      <ul className="day__list" aria-label="Consultas do dia">
        {appointments.data.map((appointment) => {
          const workplace = byId.get(appointment.workplaceId);
          return (
            <li key={appointment.id} className="card day__item">
              <span className="day__time">
                {timeRange(appointment.localStart, appointment.durationMinutes)}
              </span>
              <span className="day__who">
                <span className="day__name">{appointment.patientName}</span>
                <span className="day__place">
                  <span
                    className="dot"
                    data-testid="workplace-dot"
                    style={{ background: workplaceColor(workplace?.position ?? 1) }}
                  />
                  {workplace?.name}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="page page--day">
      <Topbar always fromDay={day} />
      <main className="day">
        <div className="day__head">
          <Link
            className="day__step"
            to={dayHref(addDays(day, -1), today)}
            aria-label="Dia anterior"
          >
            <ChevronMark direction="left" />
          </Link>
          <div className="day__title">
            {label === null ? (
              <h1 className="title day__heading">{longDate(day)}</h1>
            ) : (
              <>
                <p className="day__date">{longDate(day)}</p>
                <h1 className="title day__heading">{label}</h1>
              </>
            )}
          </div>
          <Link className="day__step" to={dayHref(addDays(day, 1), today)} aria-label="Próximo dia">
            <ChevronMark direction="right" />
          </Link>
        </div>
        {content}
      </main>
      <Link className="fab" to="/agendar" state={{ fromDay: day }}>
        <PlusMark />
        Agendar
      </Link>
    </div>
  );
}
