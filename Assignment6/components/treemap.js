'use client';

import { useEffect, useRef } from "react";
import { treemap, hierarchy, scaleOrdinal, schemeDark2 } from "d3";
import * as d3 from "d3";

export function TreeMap(props) {
    const { margin, svg_width, svg_height, tree, selectedCell, setSelectedCell } = props;

    const width  = svg_width  - margin.left - margin.right;
    const height = svg_height - margin.top  - margin.bottom;

    const svgRef     = useRef();
    const tooltipRef = useRef();

    // ── Tooltip — created once, removed on unmount ───────────────────────
    useEffect(() => {
        const tip = d3.select("body")
            .append("div")
            .style("position",       "fixed")
            .style("background",     "rgba(0,0,0,0.75)")
            .style("color",          "#fff")
            .style("padding",        "6px 12px")
            .style("border-radius",  "6px")
            .style("font-size",      "13px")
            .style("pointer-events", "none")
            .style("opacity",        0)
            .style("z-index",        9999);

        tooltipRef.current = tip;
        return () => tip.remove();
    }, []);

    // ── Draw treemap whenever tree data or selection changes ──────────────
    useEffect(() => {
        if (!tree || !tree.children) return;

        const svg = d3.select(svgRef.current);
        svg.selectAll("*").remove();

        const g = svg.append("g")
            .attr("transform", `translate(${margin.left},${margin.top})`);

        // Build hierarchy and compute layout
        const root = hierarchy(tree)
            .sum(d => d.value)
            .sort((a, b) => b.value - a.value);

        treemap()
            .size([width, height])
            .paddingOuter(4)
            .paddingInner(2)
            .paddingTop(18)
            .round(true)(root);

        // Colour by depth-1 ancestor so all children of the same category share a hue
        const topNames = (root.children || []).map(d => d.data.name);
        const color    = scaleOrdinal(schemeDark2).domain(topNames);

        const getColor = (d) => {
            let node = d;
            while (node.depth > 1) node = node.parent;
            return color(node.data.name);
        };

        // ── Cells ─────────────────────────────────────────────────────────
        const cell = g.selectAll("g")
            .data(root.descendants())
            .join("g")
            .attr("transform", d => `translate(${d.x0},${d.y0})`);

        cell.append("rect")
            .attr("width",  d => Math.max(0, d.x1 - d.x0))
            .attr("height", d => Math.max(0, d.y1 - d.y0))
            .attr("fill", d => {
                if (d.depth === 0) return "#f5f5f5";
                const c = d3.color(getColor(d));
                if (!d.children) c.opacity = 0.65;  // lighten leaf cells
                return c;
            })
            .attr("stroke", d =>
                selectedCell && d.data.name === selectedCell ? "#ff6b00" : "#fff"
            )
            .attr("stroke-width", d =>
                selectedCell && d.data.name === selectedCell ? 2.5 : 0.8
            )
            .style("cursor", d => d.depth > 0 ? "pointer" : "default")
            // Click to select / deselect a cell
            .on("click", function (event, d) {
                if (d.depth === 0) return;
                setSelectedCell(selectedCell === d.data.name ? null : d.data.name);
            })
            // Tooltip: show name, count and share on hover
            .on("mouseover", function (event, d) {
                if (d.depth === 0) return;
                d3.select(this).attr("opacity", 0.8);
                const pct = root.value > 0
                    ? ((d.value / root.value) * 100).toFixed(1)
                    : "0.0";
                tooltipRef.current
                    ?.html(
                        `<strong>${d.data.name}</strong><br/>` +
                        `Patients: ${d.value.toLocaleString()}<br/>` +
                        `Share: ${pct}%`
                    )
                    .style("opacity", 1);
            })
            .on("mousemove", function (event) {
                tooltipRef.current
                    ?.style("left", (event.clientX + 14) + "px")
                    .style("top",  (event.clientY - 28) + "px");
            })
            .on("mouseout", function () {
                d3.select(this).attr("opacity", 1);
                tooltipRef.current?.style("opacity", 0);
            });

        // ── Labels ────────────────────────────────────────────────────────
        cell.append("text")
            .attr("x", 4)
            .attr("y", d => d.depth === 1 ? 13 : 14)
            .attr("font-size",   d => d.depth === 1 ? "11px" : "10px")
            .attr("font-weight", d => d.depth === 1 ? "bold" : "normal")
            .attr("fill",        d => d.depth === 1 ? "#fff" : "#222")
            .attr("pointer-events", "none")
            .text(d => {
                if (d.depth === 0) return "";
                const cellW = d.x1 - d.x0;
                return cellW > 40 ? `${d.data.name} (${d.value})` : "";
            })
            .each(function (d) {
                // Truncate text that overflows the cell width
                const self = d3.select(this);
                const maxW = d.x1 - d.x0 - 6;
                const text = self.text();
                if (text.length * 6.5 > maxW) {
                    const chars = Math.floor(maxW / 6.5) - 1;
                    self.text(chars > 3 ? text.slice(0, chars) + "…" : "");
                }
            });

    }, [tree, width, height, selectedCell]);

    return (
        <svg
            ref={svgRef}
            viewBox={`0 0 ${svg_width} ${svg_height}`}
            preserveAspectRatio="xMidYMid meet"
            style={{ width: "100%", height: "100%", border: "1px solid #eee", borderRadius: "6px" }}
        />
    );
}