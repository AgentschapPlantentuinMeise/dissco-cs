import { useTranslation } from 'react-i18next';
import { LuAward } from 'react-icons/lu';
import { Disclosure } from '../ui/Disclosure';
import { HonourBoardQuarter } from '../../hooks/use-site-honour-board';

// The names in a quarter's pool, as the last line of the quarter's panel: closed by default, the
// bars on the line already show how many. Plain text, not chips, so the names do not read as
// buttons. Nothing at all while loading or when nobody is in the pool.
export function PoolNames({ quarter }: { quarter: HonourBoardQuarter }) {
  const { t } = useTranslation('dissco-cs');
  const pool = quarter.data?.pool ?? [];
  const youUrn = quarter.data?.you?.userUrn;
  const winnerUrn = quarter.data?.winner?.userUrn;

  if (pool.length === 0) {
    return null;
  }

  return (
    <div className="col-span-full px-6 py-3 border-t border-cs-primary/10">
      <Disclosure variant="inline" title={t('honour_board_pool_count', { count: pool.length })}>
        <ul className="list-none m-0 p-0 flex flex-wrap items-center gap-y-1 text-[0.9rem] leading-relaxed">
          {pool.map(entry => (
            <li
              key={entry.userUrn}
              className="inline-flex items-center after:content-[''] after:w-1 after:h-1 after:mx-2.5 after:rounded-full after:bg-line-strong last:after:hidden"
            >
              {entry.userUrn === winnerUrn ? (
                <span className="inline-flex items-center gap-1 font-semibold text-award-600">
                  <LuAward aria-label={t('honour_board_winner_label')} />
                  {entry.userUrn === youUrn ? t('honour_board_you') : entry.name}
                </span>
              ) : entry.userUrn === youUrn ? (
                <span className="font-semibold text-cs-secondary">{t('honour_board_you')}</span>
              ) : (
                <span className="text-strong">{entry.name}</span>
              )}
            </li>
          ))}
        </ul>
      </Disclosure>
    </div>
  );
}
