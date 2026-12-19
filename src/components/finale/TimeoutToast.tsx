import { useAppDispatch } from "../../state/store";

/** The "server error" that slides down after the user comes back from the gift. OK restarts everything. */
export default function TimeoutToast() {
  const dispatch = useAppDispatch();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[120] flex justify-center p-3" role="alertdialog" aria-labelledby="to-title" aria-describedby="to-desc">
      <div className="pointer-events-auto w-full max-w-md rounded-xl border border-red-200 bg-white p-4 shadow-2xl ring-1 ring-black/5" style={{ animation: "slide-down .55s cubic-bezier(.2,.9,.3,1) both" }}>
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-lg">⚠️</div>
          <div className="flex-1">
            <h2 id="to-title" className="text-base font-bold text-slate-900">Connection Timed Out!</h2>
            <p id="to-desc" className="mt-1 text-sm text-slate-600">
              Our servers couldn't process your request.
              <br />
              Please try again.
            </p>
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button type="button" autoFocus onClick={() => dispatch({ type: "RESET" })} className="rounded-lg bg-[#14315f] px-6 py-2 text-sm font-bold text-white hover:bg-[#0e2347]">
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
