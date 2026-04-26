'use client';

import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { getNodes } from '../utils/getNodes';
import { getLinks } from '../utils/getLinks';
import { drag } from '../utils/drag';

export function Graph(props) {
    const { margin, svg_width, svg_height, data } = props;

    const nodes = getNodes({ rawData: data });
    const links = getLinks({ rawData: data });

    const width  = svg_width  - margin.left - margin.right;
    const height = svg_height - margin.top  - margin.bottom;

    const lineWidth = d3.scaleLinear()
        .range([2, 6])
        .domain([d3.min(links, d => d.value), d3.max(links, d => d.value)]);

    const radius = d3.scaleLinear()
        .range([10, 50])
        .domain([d3.min(nodes, d => d.value), d3.max(nodes, d => d.value)]);

    const color = d3.scaleOrdinal()
        .range(d3.schemeCategory10)
        .domain(nodes.map(d => d.name));

    const d3Selection = useRef();
    const legendRef   = useRef();
    const wrapperRef  = useRef();  // position:relative container for tooltip

    // ── Q1.4  Tooltip — one <div> per mount, lives inside wrapperRef ─────
    const tooltipRef = useRef();

    useEffect(() => {
        const tooltip = d3.select(wrapperRef.current)
            .append('div')
            .style('position',       'absolute')
            .style('background',     'rgba(0,0,0,0.75)')
            .style('color',          '#fff')
            .style('padding',        '5px 10px')
            .style('border-radius',  '4px')
            .style('font-size',      '13px')
            .style('pointer-events', 'none')
            .style('opacity',        0);

        tooltipRef.current = tooltip;
        return () => tooltip.remove();
    }, []);

    // ── Force simulation ─────────────────────────────────────────────────
    useEffect(() => {
        const simulation = d3.forceSimulation(nodes)
            .force('link',    d3.forceLink(links).id(d => d.name).distance(d => 20 / d.value))
            .force('charge',  d3.forceManyBody())
            .force('centrer', d3.forceCenter(width / 2, height / 2))
            .force('y',       d3.forceY([height / 2]).strength(0.02))
            .force('collide', d3.forceCollide().radius(d => radius(d.value) + 20))
            .tick(3000);

        const g = d3.select(d3Selection.current);
        g.selectAll('*').remove();

        // ── Links ────────────────────────────────────────────────────────
        const link = g.append('g')
            .attr('stroke',         '#999')
            .attr('stroke-opacity', 0.6)
            .selectAll('line')
            .data(links)
            .join('line')
            .attr('stroke-width', d => lineWidth(d.value));

        // ── Nodes ────────────────────────────────────────────────────────
        const nodeEnter = g.append('g')
            .attr('stroke',       '#fff')
            .attr('stroke-width', 1.5)
            .selectAll('circle')
            .data(nodes)
            .enter();

        const point = nodeEnter.append('circle')
            .attr('r',    d => radius(d.value))
            .attr('fill', d => color(d.name))
            .style('cursor', 'pointer')
            .call(drag(simulation));

        // ── Q1.3  Node text labels REMOVED ───────────────────────────────

        // ── Q1.4  Mouse event callbacks ───────────────────────────────────

        // Show the node's name when the mouse enters a node
        function handleMouseOver(event, d) {
            tooltipRef.current
                .text(d.name)
                .style('opacity', 1);
        }

        // Reposition the tooltip to follow the cursor
        function handleMouseMove(event) {
            const rect = wrapperRef.current.getBoundingClientRect();
            tooltipRef.current
                .style('left', (event.clientX - rect.left + 12) + 'px')
                .style('top',  (event.clientY - rect.top  - 28) + 'px');
        }

        // Hide the tooltip when the mouse leaves a node
        function handleMouseOut() {
            tooltipRef.current.style('opacity', 0);
        }

        // Attach all three mouse events to every node circle
        point
            .on('mouseover', handleMouseOver)
            .on('mousemove', handleMouseMove)
            .on('mouseout',  handleMouseOut);

        // ── Tick: update positions ────────────────────────────────────────
        simulation.on('tick', () => {
            link
                .attr('x1', d => d.source.x)
                .attr('y1', d => d.source.y)
                .attr('x2', d => d.target.x)
                .attr('y2', d => d.target.y);

            point
                .attr('cx', d => d.x)
                .attr('cy', d => d.y);
        });

        // ── Q1.3  Legend in the upper-left corner ─────────────────────────
        const legendG = d3.select(legendRef.current);
        legendG.selectAll('*').remove();

        const PAD   = 14;
        const ITEM  = 24;
        const BOX_W = 152;
        const BOX_H = PAD * 2 + 18 + nodes.length * ITEM;

        legendG.append('rect')
            .attr('width',        BOX_W)
            .attr('height',       BOX_H)
            .attr('rx',           6)
            .attr('fill',         'rgba(255,255,255,0.88)')
            .attr('stroke',       '#ccc')
            .attr('stroke-width', 1);

        legendG.append('text')
            .attr('x',  PAD)
            .attr('y',  PAD + 2)
            .attr('dominant-baseline', 'hanging')
            .attr('font-size',   '11px')
            .attr('font-weight', 'bold')
            .attr('fill', '#444')
            .text('Attributes');

        nodes.forEach((d, i) => {
            const row = legendG.append('g')
                .attr('transform', `translate(${PAD}, ${PAD + 18 + i * ITEM})`);

            row.append('circle')
                .attr('cx',   7)
                .attr('cy',   7)
                .attr('r',    7)
                .attr('fill', color(d.name));

            row.append('text')
                .attr('x',  20)
                .attr('y',   7)
                .attr('dominant-baseline', 'middle')
                .attr('font-size', '12px')
                .attr('fill', '#333')
                .text(d.name);
        });

        return () => simulation.stop();
    }, [width, height]);

    return (
        <div ref={wrapperRef} style={{ position: 'relative', width: '100%' }}>
            <svg
                viewBox={`0 0 ${svg_width} ${svg_height}`}
                preserveAspectRatio="xMidYMid meet"
                style={{ width: '100%', height: '100%' }}
            >
                <g ref={d3Selection} transform={`translate(${margin.left}, ${margin.top})`} />
                <g ref={legendRef}   transform={`translate(${margin.left + 8}, ${margin.top + 8})`} />
            </svg>
        </div>
    );
}