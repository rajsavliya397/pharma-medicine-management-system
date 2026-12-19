import { Link } from "react-router-dom";

const StatCard = ({
  title,
  value,
  icon,
  color,
  subtitle,
  to
}) => {
  const content = (
    <>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="mb-2.5 text-[13px] text-slate-500">{title}</p>
          <h3 className="mb-1.5 m-0 text-[25px] font-bold text-slate-800">{value}</h3>
          {subtitle && (
            <small className="text-slate-500">{subtitle}</small>
          )}
        </div>

        <div
          className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-[23px]"
          style={{
            background: `${color}15`,
            color
          }}
        >
          {icon}
        </div>
      </div>
    </>
  );

  if (to) {
    return (
      <Link
        className="block h-full rounded-[14px] border border-slate-200 bg-white p-5 text-inherit no-underline shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-pharma-100 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pharma-600"
        to={to}
        aria-label={`Open ${title}`}
      >
        {content}
      </Link>
    );
  }

  return <div className="h-full rounded-[14px] border border-slate-200 bg-white p-5">{content}</div>;
};

export default StatCard;