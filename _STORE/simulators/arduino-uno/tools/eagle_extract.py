#!/usr/bin/env python3
"""eagle_extract.py — read Arduino's official Eagle files (UNO-TH_Rev3e.sch / .brd)
and write plain data files for the simulator.

Usage:
    python3 tools/eagle_extract.py references/arduino/cad data/official-board

Outputs (all derived from the Eagle files; nothing is typed in by hand):
    parts.csv     one row per schematic part: name, value, library, deviceset, device, package,
                  and, where the part is on the board, x, y (mm), rotation, side
    nets.json     net name -> list of [part, pad, pin-name] (board connectivity, with the
                  schematic pin name for each pad where the library defines it)
    outline.json  board outline segments (Dimension layer) and drill holes, in mm
    pads.json     every pad of every placed part: part, pad, x, y (mm, board coordinates)

Licence of the source data: CC BY-SA 4.0 (Arduino). These outputs are a derived work
under the same licence.
"""
import csv, json, math, os, sys
import xml.etree.ElementTree as ET


def load(path):
    return ET.parse(path).getroot().find("drawing")


def rot_info(rot):
    """Eagle rotation string, e.g. 'R90', 'MR180', 'SR45' -> (degrees, mirrored)."""
    if not rot:
        return 0.0, False
    mirrored = "M" in rot
    digits = "".join(c for c in rot if c.isdigit() or c == ".")
    return (float(digits) if digits else 0.0), mirrored


def transform(px, py, ex, ey, rot):
    """Package-local pad position -> board position (Eagle: mirror about Y axis, then rotate)."""
    deg, mirrored = rot_info(rot)
    if mirrored:
        px = -px
    a = math.radians(deg)
    return (ex + px * math.cos(a) - py * math.sin(a),
            ey + px * math.sin(a) + py * math.cos(a))


def main(src, out):
    sch = load(os.path.join(src, "UNO-TH_Rev3e.sch"))
    brd = load(os.path.join(src, "UNO-TH_Rev3e.brd"))
    os.makedirs(out, exist_ok=True)

    # ---- schematic: parts, and pin <-> pad maps from the libraries ----------------------
    libs = {}
    for lib in sch.find("schematic/libraries"):
        libs[lib.get("name")] = lib
    pin_of_pad = {}          # (part, pad) -> pin name, via the device's <connects>
    rows = {}
    for p in sch.find("schematic/parts"):
        name, libname = p.get("name"), p.get("library")
        ds_name, dev_name = p.get("deviceset"), p.get("device")
        package = ""
        lib = libs.get(libname)
        if lib is not None:
            for ds in lib.iter("deviceset"):
                if ds.get("name") != ds_name:
                    continue
                for dev in ds.iter("device"):
                    if dev.get("name") != dev_name:
                        continue
                    package = dev.get("package") or ""
                    for c in dev.iter("connect"):
                        for pad in c.get("pad").split():
                            pin_of_pad[(name, pad)] = c.get("pin")
        rows[name] = dict(name=name, value=p.get("value") or ds_name, library=libname,
                          deviceset=ds_name, device=dev_name, package=package,
                          x_mm="", y_mm="", rot="", side="")

    # ---- board: placement --------------------------------------------------------------
    blibs = {lib.get("name"): lib for lib in brd.find("board/libraries")}
    pads_out = []
    for e in brd.find("board/elements"):
        name = e.get("name")
        x, y, rot = float(e.get("x")), float(e.get("y")), e.get("rot") or "R0"
        side = "bottom" if rot_info(rot)[1] else "top"
        r = rows.setdefault(name, dict(name=name, value=e.get("value"), library=e.get("library"),
                                       deviceset="", device="", package=e.get("package"),
                                       x_mm="", y_mm="", rot="", side=""))
        r.update(x_mm=f"{x:.3f}", y_mm=f"{y:.3f}", rot=rot, side=side, value=e.get("value") or r["value"],
                 package=r["package"] or e.get("package"))
        lib = blibs.get(e.get("library"))
        pkg = None
        if lib is not None:
            for pk in lib.iter("package"):
                if pk.get("name") == e.get("package"):
                    pkg = pk
                    break
        if pkg is not None:
            for pd in list(pkg.iter("pad")) + list(pkg.iter("smd")):
                bx, by = transform(float(pd.get("x")), float(pd.get("y")), x, y, rot)
                pads_out.append(dict(part=name, pad=pd.get("name"), kind=pd.tag,
                                     x_mm=round(bx, 3), y_mm=round(by, 3),
                                     drill_mm=float(pd.get("drill")) if pd.get("drill") else None))

    # ---- board: connectivity (signals) -------------------------------------------------
    nets = {}
    for s in brd.find("board/signals"):
        refs = []
        for c in s.iter("contactref"):
            part, pad = c.get("element"), c.get("pad")
            refs.append([part, pad, pin_of_pad.get((part, pad), "")])
        if refs:
            nets[s.get("name")] = sorted(refs)

    # ---- board: outline and holes ------------------------------------------------------
    outline = dict(segments=[], holes=[])
    for w in brd.find("board/plain"):
        if w.tag == "wire" and w.get("layer") == "20":
            outline["segments"].append(dict(x1=float(w.get("x1")), y1=float(w.get("y1")),
                                            x2=float(w.get("x2")), y2=float(w.get("y2")),
                                            curve=float(w.get("curve") or 0)))
        if w.tag == "hole":
            outline["holes"].append(dict(x=float(w.get("x")), y=float(w.get("y")),
                                         drill=float(w.get("drill"))))
    xs = [v for s in outline["segments"] for v in (s["x1"], s["x2"])]
    ys = [v for s in outline["segments"] for v in (s["y1"], s["y2"])]
    if xs:
        outline["bbox_mm"] = dict(xmin=min(xs), xmax=max(xs), ymin=min(ys), ymax=max(ys),
                                  width=round(max(xs) - min(xs), 3),
                                  height=round(max(ys) - min(ys), 3))

    # ---- write -------------------------------------------------------------------------
    with open(os.path.join(out, "parts.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(next(iter(rows.values())).keys()))
        w.writeheader()
        for k in sorted(rows):
            w.writerow(rows[k])
    json.dump(nets, open(os.path.join(out, "nets.json"), "w"), indent=1)
    json.dump(outline, open(os.path.join(out, "outline.json"), "w"), indent=1)
    json.dump(pads_out, open(os.path.join(out, "pads.json"), "w"), indent=0)
    print(f"parts: {len(rows)} (placed on board: {sum(1 for r in rows.values() if r['x_mm'])})")
    print(f"nets: {len(nets)}  pads: {len(pads_out)}  outline segments: {len(outline['segments'])}"
          f"  holes: {len(outline['holes'])}")
    if "bbox_mm" in outline:
        print("outline bbox (mm):", outline["bbox_mm"])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
