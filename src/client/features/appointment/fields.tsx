import { useRef } from 'react';
import { bookingDurations, normalisePhone, PATIENT_NAME_MAX } from '../../../shared/appointment.js';
import { addDays, parseDay } from '../../../shared/local-date.js';
import { normaliseTypedName } from '../../../shared/text.js';
import { type Workplace, WORKPLACE_PALETTE, workplaceColor } from '../../../shared/workplace.js';
import { errorClass, hiddenClass } from '../../common/ui.js';

/** What the booking form and the edit form both ask for. */
export interface Fields {
  patientName: string;
  patientPhone: string;
  day: string;
  localStart: string;
  durationMinutes: number;
  workplaceId: string | null;
}

export type Errors = Partial<
  Record<'patientName' | 'patientPhone' | 'localStart' | 'workplaceId', string>
>;

/** The field rules both forms apply before sending, with their messages. */
export function validate(fields: Fields, workplace: Workplace | undefined): Errors {
  const found: Errors = {};
  if (normaliseTypedName(fields.patientName) === '') {
    found.patientName = 'Digite o nome do paciente.';
  }
  if (normalisePhone(fields.patientPhone) === undefined) {
    found.patientPhone = 'Telefone com DDD, só números.';
  }
  if (fields.localStart === '') {
    found.localStart = 'Escolha o horário.';
  }
  if (workplace === undefined) {
    found.workplaceId = 'Escolha o local.';
  }
  return found;
}

/**
 * Paciente, Telefone, Dia, Início, Duração and Local (captures 09 and 14). `places` are the chips
 * offered, in order; `otherDay` names a day that is neither today nor tomorrow.
 */
export function AppointmentFields({
  fields,
  errors,
  today,
  places,
  otherDay,
  onChange,
}: {
  fields: Fields;
  errors: Errors;
  today: string;
  places: Workplace[];
  otherDay: (day: string) => string;
  onChange: (patch: Partial<Fields>) => void;
}) {
  const dateInput = useRef<HTMLInputElement>(null);
  const tomorrow = addDays(today, 1);
  const isOtherDay = fields.day !== today && fields.day !== tomorrow;
  return (
    <>
      <div className="booking__field">
        <label className="booking__label" htmlFor="paciente">
          Paciente
        </label>
        <input
          id="paciente"
          maxLength={PATIENT_NAME_MAX}
          className="booking__input"
          type="text"
          autoFocus
          autoComplete="off"
          value={fields.patientName}
          aria-invalid={errors.patientName === undefined ? undefined : true}
          onChange={(event) => {
            onChange({ patientName: event.target.value });
          }}
        />
        <FieldError message={errors.patientName} />
      </div>

      <div className="booking__field">
        <label className="booking__label" htmlFor="telefone">
          Telefone <span className="booking__optional">(opcional)</span>
        </label>
        <input
          id="telefone"
          className="booking__input"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="(11) 90000-0000"
          value={fields.patientPhone}
          aria-invalid={errors.patientPhone === undefined ? undefined : true}
          onChange={(event) => {
            onChange({ patientPhone: event.target.value });
          }}
        />
        <FieldError message={errors.patientPhone} />
      </div>

      <fieldset className="booking__group">
        <legend className="booking__label">Dia</legend>
        <div className="chips">
          <button
            type="button"
            className="chip"
            aria-pressed={fields.day === today}
            onClick={() => {
              onChange({ day: today });
            }}
          >
            Hoje
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={fields.day === tomorrow}
            onClick={() => {
              onChange({ day: tomorrow });
            }}
          >
            Amanhã
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={isOtherDay}
            onClick={() => {
              const input = dateInput.current;
              try {
                input?.showPicker();
              } catch {
                input?.focus();
              }
            }}
          >
            {isOtherDay ? otherDay(fields.day) : 'Outro dia…'}
          </button>
          <input
            ref={dateInput}
            className={hiddenClass}
            type="date"
            aria-label="Data da consulta"
            tabIndex={-1}
            value={fields.day}
            onChange={(event) => {
              const day = parseDay(event.target.value);
              if (day !== undefined) {
                onChange({ day });
              }
            }}
          />
        </div>
      </fieldset>

      <div className="booking__pair">
        <div className="booking__field">
          <label className="booking__label" htmlFor="inicio">
            Início
          </label>
          <input
            id="inicio"
            className="booking__input"
            type="time"
            value={fields.localStart}
            aria-invalid={errors.localStart === undefined ? undefined : true}
            onChange={(event) => {
              onChange({ localStart: event.target.value });
            }}
          />
          <FieldError message={errors.localStart} />
        </div>
        <div className="booking__field">
          <label className="booking__label" htmlFor="duracao-consulta">
            Duração
          </label>
          <select
            id="duracao-consulta"
            className="booking__input booking__select"
            value={fields.durationMinutes}
            onChange={(event) => {
              onChange({ durationMinutes: Number(event.target.value) });
            }}
          >
            {bookingDurations.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} min
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="booking__group">
        <legend className="booking__label">Local</legend>
        <div className="chips chips--wrap">
          {places.map((option) => {
            const pressed = option.id === fields.workplaceId;
            const color = workplaceColor(option.position);
            return (
              <button
                key={option.id}
                type="button"
                className="chip"
                aria-pressed={pressed}
                onClick={() => {
                  onChange({ workplaceId: pressed ? null : option.id });
                }}
              >
                <span
                  className="dot dot--small"
                  style={{ background: pressed ? onDark(color) : color }}
                />
                {option.name}
              </button>
            );
          })}
        </div>
        <FieldError message={errors.workplaceId} />
      </fieldset>
    </>
  );
}

/** The lilás and amber dots read poorly on a pressed (índigo) chip; captures 09 and 14 lighten them. */
function onDark(color: string): string {
  if (color === WORKPLACE_PALETTE[0]) {
    return '#B9A8FF';
  }
  return color === WORKPLACE_PALETTE[1] ? '#FFC94A' : color;
}

function FieldError({ message }: { message: string | undefined }) {
  return message === undefined ? null : (
    <p role="alert" className={errorClass}>
      {message}
    </p>
  );
}
