import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useOnScreen } from "@/components/house/bits";
import { BLANK_CARD, detailsOf, faceOf, type MyCard } from "@/components/registry/card-face";
import { faceOnly } from "@/components/registry/face";
import { drawCard } from "@/components/registry/idcard";
import { PrintTouch } from "@/components/registry/print-touch";
import { useAuth } from "@/lib/auth/auth-context";
import { getMyCard } from "@/lib/members.functions";
import { useTheme } from "@/lib/theme/theme-context";

/** The card on the public pages, both sides, set out like the object it is:
 *  blank to a visitor, your own once you sign in. */
export default function HouseCard() {
  const load = useServerFn(getMyCard);
  const { session } = useAuth();
  const { brand } = useTheme();
  const token = session?.access_token;
  const [ref, seen] = useOnScreen<HTMLDivElement>("400px");
  const [mine, setMine] = useState<MyCard | null>(null);
  // The picture and whose it is change together, so the label never runs ahead of it.
  const [shown, setShown] = useState<{ front: string; back: string; of: MyCard | null } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    setMine(null); setPhoto(null);
    if (token && seen) load({ data: { token } }).then(setMine).catch(() => {});
  }, [session?.user?.id, seen]);

  useEffect(() => {
    let on = true;
    const face = mine ? faceOf(mine) : { ...BLANK_CARD, host: window.location.host };
    Promise.all([drawCard("front", face), drawCard("back", face)])
      .then(([f, b]) => on && setShown({ front: f.toDataURL("image/png"), back: b.toDataURL("image/png"), of: mine }))
      .catch(() => {});
    if (mine?.avatar) faceOnly(mine.avatar).then((p) => on && setPhoto(p)).catch(() => {});
    return () => { on = false; };
  }, [mine, brand]);

  return (
    <div ref={ref} className="reg k-housecard">
      {shown && <>
        <div className="k-card3d k-card3d-back">
          <img src={shown.back} alt="The back of the card" />
        </div>
        <div className="k-card3d k-card3d-front">
          <img src={shown.front} alt={shown.of ? `Your KORE ID card, ${shown.of.koreId}` : "A blank KORE ID card"} />
          {shown.of && <PrintTouch details={{ ...detailsOf(shown.of), photo }} />}
        </div>
      </>}
    </div>
  );
}
