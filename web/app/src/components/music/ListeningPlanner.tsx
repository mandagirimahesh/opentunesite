import { RadioTower } from 'lucide-react';
import { useId, useState } from 'react';

const rates = [64, 128, 192, 320];
const decimal = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

/** A local estimate for a constant bitrate, independent of the current stream. */
export function ListeningPlanner() {
  const [rate, setRate] = useState(128);
  const [minutes, setMinutes] = useState('60');
  const id = useId();
  const duration = Number(minutes);
  const valid = Number.isInteger(duration) && duration >= 1 && duration <= 1440;
  const mbPerMinute = rate * 60 / 8 / 1000;
  const mb = mbPerMinute * duration;
  const time = Math.floor(1000 / mbPerMinute);

  return (
    <section aria-labelledby={id} className="w-full rounded-[18px] bg-quinary p-4 text-primary">
      <h2 id={id} className="flex items-center gap-2 type-title-2-emphasized">
        <RadioTower size={18} className="text-key" aria-hidden="true" />
        Streaming data planner
      </h2>
      <div className="my-3 flex flex-wrap items-end gap-3.5">
        <div className="min-w-0 flex-[2_1_250px]" role="group" aria-label="Audio bitrate in kbps">
          <p className="mb-1.5 type-callout-emphasized text-secondary">Bitrate (kbps)</p>
          <div className="grid grid-cols-4 gap-0.5 rounded-pill bg-segmented p-[3px]">
            {rates.map(value => (
              <button
                key={value}
                type="button"
                aria-pressed={rate === value}
                onClick={() => setRate(value)}
                className="h-9 rounded-pill type-body-emphasized text-secondary hover:text-primary aria-pressed:bg-segmented-selected aria-pressed:text-primary"
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        <label className="min-w-0 flex-[1_1_100px] type-callout-emphasized text-secondary">
          Minutes
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            value={minutes}
            aria-invalid={!valid}
            aria-describedby={valid ? undefined : id + '-result'}
            onChange={e => setMinutes(e.currentTarget.value)}
            className="mt-1.5 block h-[42px] w-full rounded-[10px] border-0 bg-page px-3 text-[16px] text-primary tabular-nums"
          />
        </label>
        <output id={id + '-result'} className="flex min-h-[46px] flex-[2_1_190px] flex-col justify-center tabular-nums">
          {valid ? (
            <>
              <strong className="type-large-title-emphasized">{mb >= 1000 ? decimal.format(mb / 1000) + ' GB' : decimal.format(mb) + ' MB'}</strong>
              <span className="type-callout text-secondary">1 GB lasts about {Math.floor(time / 60)} h {time % 60} min</span>
            </>
          ) : 'Enter 1 to 1,440 whole minutes.'}
        </output>
      </div>
      <p className="type-callout text-secondary">Audio only. Buffering and artwork can use extra data. These estimates don’t change playback quality.</p>
    </section>
  );
}
