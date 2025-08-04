const DATAURL = "owid-covid-data.csv";

let sceneIdx = 0, continentFilter='All', country1='', country2='',
    data, worldWeeks, continentWeeks, allContinents, allCountries, lastWeekStr,
    timePeriodFilter='latest', viewModeFilter='absolute', minPopulationFilter=0, 
    sortFilter='cases_desc', searchFilter='';

const continentColors = d3.scaleOrdinal()
  .domain(['Africa','Asia','Europe','North America','Oceania','South America','Other'])
  .range(['#E08214', '#4575B4', '#D73027', '#35978F', '#8073AC', '#F781BF', '#636363']);

const continentColorsHover = d3.scaleOrdinal()
  .domain(['Africa','Asia','Europe','North America','Oceania','South America','Other'])
  .range(['#B35806', '#08519C', '#A50F15', '#1B7837', '#5B4A81', '#E31A1C', '#252525']);

d3.csv(DATAURL, d3.autoType).then(raw => {
  data = raw.filter(d => d.date && d.new_cases !== undefined && d.location && d.continent && !['World'].includes(d.location));
  data.forEach(d => d.date = new Date(d.date));
  data = data.filter(d => d.date > new Date("2019-12-29"));

  addWeekFields(data);

  worldWeeks = d3.rollups(data, v=>d3.sum(v, d=>d.new_cases), d=>d.week)
    .map(d=>({week: d[0], new_cases: d[1]}));
  worldWeeks.sort((a,b)=>d3.ascending(a.week, b.week));
  lastWeekStr = worldWeeks[worldWeeks.length-1].week;

  continentWeeks = Array.from(d3.flatGroup(data, d=>d.continent, d=>d.week),
    ([continent, week, vals])=>({
      continent, week, new_cases:d3.sum(vals, d=>d.new_cases)
    }));

  allContinents = Array.from(new Set(continentWeeks.map(d=>d.continent)));
  allCountries = Array.from(new Set(data.map(d=>d.location))).sort();
  country1 = allCountries.includes('United States') ? 'United States' : allCountries[0];
  country2 = allCountries.includes('India') ? 'India' : allCountries[1];

  populateSelectors();

  setTimeout(() => {
    renderScene();
  }, 20);
});


function populateSelectors() {
  let continents = ['All',...allContinents];
  let selCont = d3.select("#continentSelect");
  selCont.selectAll("option").remove();
  continents.forEach(cont => selCont.append("option").text(cont).attr("value", cont));
  selCont.property("value", continentFilter);
  selCont.on("change", function() {
    continentFilter = this.value;
    let showCont = continentFilter==='All' ? allContinents : [continentFilter];
    let subCountries = data.filter(d=>showCont.includes(d.continent)).map(d=>d.location);
    let uniqCountries = Array.from(new Set(subCountries)).sort();
    fillCountrySelects(uniqCountries);
    renderScene();
  });
  fillCountrySelects(allCountries);
  
  setupExploreControls();
}

function fillCountrySelects(choices) {
  function fill(sel, val) {
    sel.selectAll("option").remove();
    choices.forEach(c => sel.append("option").attr("value", c).text(c));
    if(choices.includes(val)) sel.property("value", val);
  }
  fill(d3.select("#countrySelect1"), country1);
  fill(d3.select("#countrySelect2"), country2);
  d3.select("#countrySelect1").on("change", function() { country1 = this.value; renderScene(); });
  d3.select("#countrySelect2").on("change", function() { country2 = this.value; renderScene(); });
}

function setupExploreControls() {
  d3.select("#timePeriodSelect").on("change", function() {
    timePeriodFilter = this.value;
    renderScene();
  });
  
  d3.select("#viewModeSelect").on("change", function() {
    viewModeFilter = this.value;
    renderScene();
  });
  
  d3.select("#countrySearch").on("input", function() {
    searchFilter = this.value.toLowerCase();
    renderScene();
  });
  
  d3.select("#minPopulationSelect").on("change", function() {
    minPopulationFilter = +this.value;
    renderScene();
  });
  
  d3.select("#sortSelect").on("change", function() {
    sortFilter = this.value;
    renderScene();
  });
  
  d3.select("#clearSelection").on("click", function() {
    country1 = '';
    country2 = '';
    d3.select("#countrySelect1").property("value", "");
    d3.select("#countrySelect2").property("value", "");
    renderScene();
  });
}

function renderScene() {
  d3.select("#vis").selectAll("*").remove();
  d3.select("#annotations").html("");
  d3.select("#explore-controls").style("display", sceneIdx===3 ? null : "none");
  d3.select("#nextBtn").style("display", sceneIdx===3 ? "none" : null);
  scenes[sceneIdx]();
}

const scenes = [
  scene1_worldOverview,
  scene2_continents,
  scene3_casesVsPopulation,
  scene4_explore
];

function scene1_worldOverview() {
  const svg = d3.select("#vis"),
        width = 940, height = 480,
        margin = { top: 60, right: 45, bottom: 70, left: 115 };

  svg.selectAll("*").remove();

  if (!worldWeeks[0].date) worldWeeks.forEach(d => d.date = weekStringToDate(d.week));

  const yearTicks = d3.range(2020, 2025).map(y => new Date(Date.UTC(y,0,1)));

  const x = d3.scaleTime()
    .domain([new Date(Date.UTC(2020, 0, 1)), new Date(Date.UTC(2024, 6, 31))])
    .range([margin.left, width - margin.right]);

  const y = d3.scaleLinear()
    .domain([0, d3.max(worldWeeks, d => d.new_cases) * 1.1])
    .nice(5)
    .range([height - margin.bottom, margin.top]);

  svg.append("g")
    .attr("class", "grid")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y)
      .ticks(5)
      .tickSize(-(width - margin.left - margin.right))
      .tickFormat(""))
    .selectAll("line")
    .attr("stroke", "#f0f0f0")
    .attr("stroke-opacity", 0.6)
    .attr("stroke-dasharray", "2,3");

  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(
      d3.axisBottom(x)
        .tickValues(yearTicks)
        .tickFormat(d => d.getUTCFullYear())
    )
    .selectAll("text")
    .attr("text-anchor", "middle")
    .attr("font-size", 16);

  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(
      d3.axisLeft(y)
        .ticks(6)
        .tickFormat(d3.format(","))
    )
    .selectAll("text")
    .attr("font-size", 14);

  svg.append("text")
    .attr("x", width / 2)
    .attr("y", height - 26)
    .attr("text-anchor", "middle")
    .attr("font-size", "18px")
    .attr("font-weight", "600")
    .attr("fill", "#223")
    .text("Year");

  svg.append("text")
    .attr("x", -(height/2 ))
    .attr("y", 15)
    .attr("transform", "rotate(-90)")
    .attr("text-anchor", "middle")
    .attr("font-size", "18px")
    .attr("font-weight", "600")
    .attr("fill", "#223")
    .text("Weekly New Cases");

  svg.append("text")
    .attr("x", width / 2)
    .attr("y", margin.top - 48)
    .attr("text-anchor", "middle")
    .attr("font-size", "1.2em")
    .attr("fill", "#444")
    .attr("font-weight", "bold")
    .text(
      `${d3.timeFormat("%B %Y")(data[0].date)} — ${d3.timeFormat("%B %Y")(data[data.length - 1].date)}`
    );

  const barWidth = (x(worldWeeks[1].date) - x(worldWeeks[0].date)) * 0.85;
  svg.selectAll(".bar")
    .data(worldWeeks)
    .join("rect")
    .attr("class", "bar")
    .attr("x", d => x(d.date) - barWidth / 2)
    .attr("y", d => y(d.new_cases))
    .attr("width", barWidth)
    .attr("height", d => y(0) - y(d.new_cases))
    .attr("fill", "#4A90E2")
    .attr("rx", 3)
    .attr("ry", 3)
    .attr("opacity", 0.8)
    .style("stroke", "#fff")
    .style("stroke-width", 0.5)
    .on("mouseover", function (event, d) {
      d3.select(this)
        .attr("fill", "#2E5C8A")
        .attr("opacity", 1)
        .style("stroke-width", 1);
      svg.append("text")
        .attr("id", "barchart-tip")
        .attr("x", x(d.date))
        .attr("y", y(d.new_cases) - 14)
        .attr("text-anchor", "middle")
        .attr("font-size", "14px")
        .attr("font-weight", 600)
        .attr("fill", "#1a1a1a")
        .style("paint-order", "stroke")
        .style("stroke", "#fff")
        .style("stroke-width", "3px")
        .style("stroke-linejoin", "round")
        .text(`${d3.format(",")(Math.round(d.new_cases))} cases`);
    })
    .on("mouseout", function (event, d) {
      d3.select(this)
        .attr("fill", "#4A90E2")
        .attr("opacity", 0.8)
        .style("stroke-width", 0.5);
      svg.select("#barchart-tip").remove();
    });

  showAnnotation(
    "Weekly new COVID-19 cases globally from 2020 until 2024, shown as weekly bars.<br><b>Major waves are visible.</b> Hover blue bars to see the exact number for that week. The x-axis shows the year."
  );

  setTimeout(() => {
    const loadingBackdrop = document.getElementById('loading-backdrop');
    if (loadingBackdrop) {
      loadingBackdrop.style.display = 'none';
    }
  }, 1200);
}

function scene2_continents() {
  const svg = d3.select("#vis"),
    width = 940,
    height = 820,
    margin = { top: 60, right: 40, bottom: 360, left: 120 };

  svg.selectAll("*").remove();

  function generateAllWeeks(startYear, endYear) {
    let allWeeks = [];
    for (let year = startYear; year <= endYear; year++) {
      for (let week = 1; week <= 52; week++) {
        allWeeks.push(`${year}-W${week.toString().padStart(2, '0')}`);
      }
      allWeeks.push(`${year}-W53`);
    }
    return allWeeks;
  }
  
  let existingWeeks = Array.from(new Set(continentWeeks.map(d => d.week))).sort();
  let startYear = parseInt(existingWeeks[0].split('-W')[0]);
  let endYear = parseInt(existingWeeks[existingWeeks.length - 1].split('-W')[0]);
  let weeks = generateAllWeeks(startYear, endYear)
    .filter(week => week >= existingWeeks[0] && week <= existingWeeks[existingWeeks.length - 1]);
  
  let C = allContinents;
  let stackBasis = weeks.map(week => {
    let o = { week: week };
    C.forEach(cont => {
      const rec = continentWeeks.find(d => d.continent === cont && d.week === week);
      o[cont] = rec ? rec.new_cases : 0;
    });
    return o;
  });
  
  for (let i = 1; i < stackBasis.length - 1; i++) {
    let current = stackBasis[i];
    let totalCurrent = C.reduce((sum, cont) => sum + current[cont], 0);
    
    if (totalCurrent === 0) {
      let prevIdx = i - 1;
      let nextIdx = i + 1;
      
      while (prevIdx >= 0 && C.reduce((sum, cont) => sum + stackBasis[prevIdx][cont], 0) === 0) {
        prevIdx--;
      }
      while (nextIdx < stackBasis.length && C.reduce((sum, cont) => sum + stackBasis[nextIdx][cont], 0) === 0) {
        nextIdx++;
      }
      
      if (prevIdx >= 0 && nextIdx < stackBasis.length) {
        let prev = stackBasis[prevIdx];
        let next = stackBasis[nextIdx];
        let ratio = (i - prevIdx) / (nextIdx - prevIdx);
        
        C.forEach(cont => {
          current[cont] = prev[cont] + (next[cont] - prev[cont]) * ratio;
        });
      }
    }
  }

  function weekStringToDate(weekStr) {
    const [y, w] = weekStr.split('-W').map(Number);
    const simple = new Date(Date.UTC(y, 0, 1 + (w - 1) * 7));
    const dow = simple.getUTCDay();
    return new Date(simple.getTime() - (dow <= 4 ? dow - 1 : dow - 8) * 864e5);
  }
  stackBasis.forEach(d => d.date = weekStringToDate(d.week));

  const janTicks = d3.range(2020, 2025).map(y => new Date(Date.UTC(y, 0, 1)));

  const x = d3.scaleTime()
    .domain([new Date(Date.UTC(2020, 0, 1)), new Date(Date.UTC(2024, 6, 31))])
    .range([margin.left, width - margin.right]);

  let stackGen = d3.stack().keys(C).order(d3.stackOrderNone).offset(d3.stackOffsetExpand),
    stackData = stackGen(stackBasis);

  const y = d3.scaleLinear().domain([0, 1]).range([height - margin.bottom, margin.top]);

  svg.append("g")
    .attr("class", "grid")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(5).tickSize(-(width - margin.left - margin.right)).tickFormat(""))
    .selectAll("line")
    .attr("stroke", "#f0f0f0")
    .attr("stroke-opacity", 0.6)
    .attr("stroke-dasharray", "2,3");

  let area = d3.area()
    .x(d => x(d.data.date))
    .y0(d => y(d[0])).y1(d => y(d[1]));
  
  svg.selectAll(".area")
    .data(stackData)
    .enter().append("path")
    .attr("class", "area")
    .attr("d", area)
    .attr("fill", d => continentColors(d.key))
    .attr("stroke", "#fff")
    .attr("stroke-width", 0.5)
    .attr("opacity", 0.85)
    .style("cursor", "pointer")
    .style("transition", "all 0.3s ease")
    .on("mouseover", function(event, d) {
      d3.select(this)
        .transition()
        .duration(200)
        .ease(d3.easeQuadOut)
        .attr("opacity", 1)
        .attr("stroke-width", 1.5)
        .attr("fill", continentColorsHover(d.key));
      
      svg.selectAll(".area")
        .filter(function(otherD) { return otherD.key !== d.key; })
        .transition()
        .duration(200)
        .ease(d3.easeQuadOut)
        .attr("opacity", 0.4);
    })
    .on("mouseout", function(event, d) {
      d3.select(this)
        .transition()
        .duration(300)
        .ease(d3.easeQuadOut)
        .attr("opacity", 0.85)
        .attr("stroke-width", 0.5)
        .attr("fill", continentColors(d.key));
      
      svg.selectAll(".area")
        .transition()
        .duration(300)
        .ease(d3.easeQuadOut)
        .attr("opacity", 0.85);
    });

  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(
      d3.axisBottom(x)
        .tickValues(janTicks)
        .tickFormat(d => d.getUTCFullYear())
    )
    .selectAll("text")
    .attr("text-anchor", "middle")
    .attr("dy", "1.2em")
    .attr("font-size", 15);

  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")))
    .selectAll("text").attr("font-size", 15);

  svg.append("text")
    .attr("x", width / 2)
    .attr("y", height - 30)
    .attr("text-anchor", "middle")
    .attr("font-size", "18px")
    .attr("font-weight", "600")
    .attr("fill", "#223")
    .text("ISO Weeks (year)");

  svg.append("text")
    .attr("x", -((height - margin.top - margin.bottom) / 2 + margin.top))
    .attr("y", 40)
    .attr("transform", "rotate(-90)")
    .attr("text-anchor", "middle")
    .attr("font-size", "16px")
    .attr("font-weight", "600")
    .attr("fill", "#223")
    .text("Share of world new cases (weekly)");

  const legendSpacing = 120;
  const totalLegendWidth = (C.length - 1) * legendSpacing;
  const legendStartX = (width - totalLegendWidth) / 2;
  const legendY = margin.top - 20;
  
  const leg = svg.selectAll(".cont-legend")
    .data(C)
    .enter().append("g")
    .attr("class", "cont-legend")
    .attr("transform", (d, i) => `translate(${legendStartX + i * legendSpacing},${legendY})`)
    .style("cursor", "pointer");
  
  leg.append("rect")
    .attr("width", 18)
    .attr("height", 18)
    .attr("fill", continentColors)
    .attr("rx", 2)
    .attr("opacity", 0.9);
    
  leg.append("text")
    .attr("x", 25)
    .attr("y", 13)
    .attr("font-size", 14)
    .attr("font-weight", 500)
    .attr("fill", "#333")
    .text(d => d);

  leg
    .on("mouseover", function(event, d) {
      const continent = d;
      
      d3.select(this).select("rect")
        .transition()
        .duration(200)
        .attr("fill", continentColorsHover(continent))
        .attr("opacity", 1);
      
      d3.select(this).select("text")
        .transition()
        .duration(200)
        .attr("font-weight", 700);
      
      svg.selectAll(".area")
        .filter(function(areaD) { return areaD.key === continent; })
        .transition()
        .duration(200)
        .attr("opacity", 1)
        .attr("stroke-width", 1.5)
        .attr("fill", continentColorsHover(continent));
      
      svg.selectAll(".area")
        .filter(function(areaD) { return areaD.key !== continent; })
        .transition()
        .duration(200)
        .attr("opacity", 0.4);
    })
    .on("mouseout", function(event, d) {
      const continent = d;
      
      d3.select(this).select("rect")
        .transition()
        .duration(300)
        .attr("fill", continentColors(continent))
        .attr("opacity", 0.9);
      
      d3.select(this).select("text")
        .transition()
        .duration(300)
        .attr("font-weight", 500);
      
      svg.selectAll(".area")
        .transition()
        .duration(300)
        .attr("opacity", 0.85)
        .attr("stroke-width", 0.5)
        .attr("fill", function(areaD) { return continentColors(areaD.key); });
    });

  function addDynamicStoryAnnotations() {
    const majorWaves = [
      { 
        period: "2020-W12 to 2020-W20", 
        startDate: new Date(2020, 2, 15), 
        endDate: new Date(2020, 4, 15),
        label: "First Wave",
        color: "#d73027"
      },
      { 
        period: "2020-W45 to 2021-W05", 
        startDate: new Date(2020, 10, 1), 
        endDate: new Date(2021, 1, 15),
        label: "Winter 2020-21",
        color: "#fc8d59"
      },
      { 
        period: "2021-W28 to 2021-W40", 
        startDate: new Date(2021, 6, 15), 
        endDate: new Date(2021, 9, 15),
        label: "Delta Wave",
        color: "#E08214"
      },
      { 
        period: "2021-W48 to 2022-W08", 
        startDate: new Date(2021, 10, 15), 
        endDate: new Date(2022, 2, 15),
        label: "Omicron Wave",
        color: "#4575b4"
      }
    ];

    majorWaves.forEach((wave, index) => {
      const periodData = stackBasis.filter(d => 
        d.date >= wave.startDate && d.date <= wave.endDate
      );
      
      if (periodData.length === 0) return;
      
      const peakWeek = periodData.reduce((max, current) => {
        const currentTotal = C.reduce((sum, continent) => sum + (current[continent] || 0), 0);
        const maxTotal = C.reduce((sum, continent) => sum + (max[continent] || 0), 0);
        return currentTotal > maxTotal ? current : max;
      });
      
      const weekTotal = C.reduce((sum, continent) => sum + (peakWeek[continent] || 0), 0);
      
      const dominantContinent = C.reduce((dominant, continent) => 
        (peakWeek[continent] || 0) > (peakWeek[dominant] || 0) ? continent : dominant
      );
      
      const dominantPercentage = weekTotal > 0 ? 
        (((peakWeek[dominantContinent] || 0) / weekTotal) * 100).toFixed(0) : "0";
      
      const peakX = x(peakWeek.date);
      
      if (peakX >= margin.left && peakX <= width - margin.right) {
        svg.append("line")
          .attr("x1", peakX)
          .attr("x2", peakX)
          .attr("y1", margin.top)
          .attr("y2", height - margin.bottom)
          .attr("stroke", wave.color)
          .attr("stroke-width", 1.5)
          .attr("stroke-dasharray", "3,3")
          .attr("opacity", 0.8);
        
        const annotationText = `${wave.label}: ${dominantContinent} ${dominantPercentage}%`;
        const textWidth = annotationText.length * 5.8;
        
        const baseY = height - margin.bottom + 35;
        const rowHeight = 12;
        const annotationY = baseY + (index * rowHeight);
        
        svg.append("line")
          .attr("x1", peakX)
          .attr("x2", peakX)
          .attr("y1", height - margin.bottom)
          .attr("y2", annotationY - 6)
          .attr("stroke", wave.color)
          .attr("stroke-width", 1)
          .attr("opacity", 0.6);
        
        let rectX = peakX - textWidth/2 - 6;
        
        if (peakX < margin.left) {
          rectX = margin.left + 10;
        } else if (peakX > width - margin.right) {
          rectX = width - margin.right - textWidth - 22;
        } else {
          if (rectX < 10) rectX = 10;
          if (rectX + textWidth + 12 > width - 10) rectX = width - textWidth - 22;
        }
        
        svg.append("rect")
          .attr("x", rectX)
          .attr("y", annotationY - 8)
          .attr("width", textWidth + 12)
          .attr("height", 12)
          .attr("fill", "rgba(255,255,255,0.95)")
          .attr("stroke", wave.color)
          .attr("stroke-width", 1.2)
          .attr("rx", 3)
          .style("filter", "drop-shadow(0 1px 2px rgba(0,0,0,0.1))");
        
        svg.append("text")
          .attr("x", rectX + textWidth/2 + 6)
          .attr("y", annotationY - 1)
          .attr("text-anchor", "middle")
          .attr("font-size", "10px")
          .attr("font-weight", "600")
          .attr("fill", wave.color)
          .text(annotationText);
      }
    });
  }

  addDynamicStoryAnnotations();

  let lastWeekWithData = null;
  for (let i = stackBasis.length - 1; i >= 0; i--) {
    const week = stackBasis[i];
    const hasData = C.some(continent => week[continent] > 0);
    if (hasData) {
      lastWeekWithData = week;
      break;
    }
  }
  
  let percentStr = 'No data available.';
  if (lastWeekWithData) {
    let weekCases = continentWeeks.filter(d => d.week === lastWeekWithData.week && C.includes(d.continent));
    let worldTot = d3.sum(weekCases, d => d.new_cases);
    percentStr = weekCases
      .filter(d => d.new_cases > 0)
      .sort((a, b) => d3.descending(a.new_cases, b.new_cases))
      .map(d =>
        `${d.continent}: <b>${Math.round(d.new_cases).toLocaleString()}</b> (${worldTot ? (100 * d.new_cases / worldTot).toFixed(1) : "0"}%)`
      )
      .join(", ");
  }

  const weekDisplayText = lastWeekWithData ? 
    `<b>Latest week with data (${lastWeekWithData.week}):</b> ${percentStr}` :
    `<b>Latest week:</b> ${percentStr}`;
    
  showAnnotation(
    `Weekly new cases per continent as a <b>percentage</b> (stacked area, 100% sum each week).<br>
    ${weekDisplayText}`
  );

  svg.append("rect")
    .attr("x", margin.left)
    .attr("y", margin.top)
    .attr("width", width - margin.left - margin.right)
    .attr("height", height - margin.top - margin.bottom)
    .attr("fill", "none")
    .attr("pointer-events", "all")
    .on("mousemove", mousemove)
    .on("mouseleave", mouseleave);

  const bisect = d3.bisector(d => d.date).left;

  const focusLine = svg.append("line")
    .style("display", "none")
    .attr("stroke", "#222")
    .attr("stroke-width", 1.2)
    .attr("y1", margin.top)
    .attr("y2", height - margin.bottom);

  function mousemove(event) {
    const [mx] = d3.pointer(event);
    const xm = x.invert(mx);

    const i = bisect(stackBasis, xm, 1);
    const w0 = stackBasis[i - 1];
    const w1 = stackBasis[i] || w0;
    const d = xm - w0.date > w1.date - xm ? w1 : w0;

    focusLine.style("display", null)
      .attr("x1", x(d.date)).attr("x2", x(d.date));

    const wk = d.week;
    const wkCases = continentWeeks.filter(r => r.week === wk && C.includes(r.continent));
    const weekTotal = d3.sum(wkCases, r => r.new_cases);

    let rows = wkCases
      .filter(r => r.new_cases > 0)
      .map(r =>
        `<span style="color:${continentColors(r.continent)};font-weight:bold;">${r.continent}:</span>
        ${Math.round(r.new_cases).toLocaleString()} (${weekTotal ? (100 * r.new_cases / weekTotal).toFixed(1) : "0"}%)`
      );

    if (!rows.length) rows = ["No data"];

    const html = `
      <div><b>Week:</b> ${wk} (${d3.timeFormat("%b %d, %Y")(d.date)})</div>
      <hr style="margin:2px 0;">
      ${rows.join("<br>")}
    `;

    showFloatingTooltip(event, html);
  }

  function mouseleave() {
    focusLine.style("display", "none");
    d3.selectAll(".scene2-tooltip").remove();
  }

  function showFloatingTooltip(event, html) {
    d3.selectAll(".scene2-tooltip").remove();
    const [mouseX, mouseY] = d3.pointer(event, svg.node());
    d3.select("#vis-container")
      .append("div")
      .attr("class", "annotation scene2-tooltip tooltip")
      .style("position", "absolute")
      .style("left", (mouseX + 50) + "px")
      .style("top", (mouseY + 130) + "px")
      .style("background", "#ffffff")
      .style("color", "#111")
      .style("padding", "9px 17px")
      .style("border", "1.5px solid #bbb")
      .style("border-radius", "6px")
      .style("font-size", "1em")
      .style("pointer-events", "none")
      .html(html);
  }
}

function scene3_casesVsPopulation() {
  const svg = d3.select("#vis"),
    width = 1100, height = 640,
    margin = { top: 60, right: 170, bottom: 70, left: 120 };

  svg.selectAll("*").remove();

  let countryStats = Array.from(
    d3.group(
      data.filter(d => d.location !== "World" && d.location !== "International" && d.population > 0 && d.new_cases >= 0),
      d => d.location
    ),
    ([country, rows]) => {
      return {
        country,
        continent: rows[0].continent || "Other",
        population: d3.max(rows, d => d.population),
        totalCases: d3.sum(rows, d => d.new_cases)
      };
    }
  ).filter(d => d.totalCases > 0 && d.population > 800);

  const worldCases = d3.sum(countryStats, d => d.totalCases);

  const x = d3.scaleLog()
    .domain([
      d3.min(countryStats, d => d.population)*0.9,
      d3.max(countryStats, d => d.population)*1.05
    ])
    .range([margin.left, width - margin.right]);
  const y = d3.scaleLog()
    .domain([
      Math.max(1, d3.min(countryStats, d => d.totalCases)*0.9),
      d3.max(countryStats, d => d.totalCases)*1.05
    ])
    .range([height-margin.bottom, margin.top]);

  svg.append("g")
    .attr("class", "grid")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x)
      .ticks(5)
      .tickSize(-(height - margin.top - margin.bottom))
      .tickFormat(""))
    .selectAll("line")
    .attr("stroke", "#f0f0f0")
    .attr("stroke-opacity", 0.7);

  svg.append("g")
    .attr("class", "grid")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y)
      .ticks(5)
      .tickSize(-(width - margin.left - margin.right))
      .tickFormat(""))
    .selectAll("line")
    .attr("stroke", "#f0f0f0")
    .attr("stroke-opacity", 0.7);

  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(
      d3.axisBottom(x)
        .ticks(5, d3.format(".2s"))
        .tickFormat(d => d3.format("~s")(d))
    )
    .append("text")
    .attr("x", width/2)
    .attr("y", 42)
    .attr("text-anchor", "middle")
    .attr("font-size", "18px")
    .attr("font-weight", 700)
    .attr("fill", "#223")
    .text("Population (log scale)");

  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(
      d3.axisLeft(y)
        .ticks(5, d3.format(".2s"))
        .tickFormat(d => d3.format("~s")(d))
    )
    .append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -((height - margin.top - margin.bottom) / 2 + margin.top))
    .attr("y", -80)
    .attr("text-anchor", "middle")
    .attr("font-size", "16px")
    .attr("font-weight", 700)
    .attr("fill", "#223")
    .text("Total COVID-19 Cases (log scale)");

  svg.selectAll(".covid-dot")
    .data(countryStats)
    .enter()
    .append("circle")
    .attr("class", "covid-dot")
    .attr("cx", d => x(d.population))
    .attr("cy", d => y(d.totalCases))
    .attr("r", 8)
    .attr("fill", d => continentColors(d.continent))
    .attr("stroke", "#fff")
    .attr("stroke-width", 1.2)
    .attr("opacity", 0.8)
    .style("cursor", "pointer")
    .on("mouseover", function(event, d) {
      d3.select(this)
        .transition()
        .duration(150)
        .attr("stroke", "#222")
        .attr("stroke-width", 3)
        .attr("opacity", 1)
        .attr("r", 10);
      const pmillion = d.population ? d.totalCases*1e6/d.population : 0;
      const [mx, my] = d3.pointer(event, svg.node());
      
      const tooltipWidth = 300;
      const tooltipHeight = 140;
      let tooltipX = mx + 15;
      let tooltipY = my + 15;
      
      if (tooltipX + tooltipWidth > width) {
        tooltipX = mx - tooltipWidth - 15;
      }
      
      if (tooltipY + tooltipHeight > height) {
        tooltipY = my - tooltipHeight - 15;
      }
      
      d3.select("#vis-container")
        .append("div")
        .attr("class", "tooltip scene3-tooltip")
        .style("position", "absolute")
        .style("left", tooltipX + "px")
        .style("top", tooltipY + "px")
        .style("padding", "10px 18px")
        .style("background", "#ffffff")
        .style("border", "1.5px solid #bbb")
        .style("border-radius", "6px")
        .style("font-size", "1em")
        .html(`
          <b>${d.country}</b><br>
          <span style="color:${continentColors(d.continent)};font-weight:bold;">${d.continent}</span><br>
          Population: <b>${Math.round(d.population).toLocaleString()}</b><br>
          Total cases: <b>${Math.round(d.totalCases).toLocaleString()}</b><br>
          Cases per million: <b>${pmillion.toFixed(0)}</b><br>
          Share of world: <b>${(100*d.totalCases/worldCases).toFixed(2)}%</b>
        `);
    })
    .on("mousemove", function(event) {
      const [mx, my] = d3.pointer(event, svg.node());
      
      const tooltipWidth = 300;
      const tooltipHeight = 140;
      let tooltipX = mx + 15;
      let tooltipY = my + 15;
      
      if (tooltipX + tooltipWidth > width) {
        tooltipX = mx - tooltipWidth - 15;
      }
      if (tooltipY + tooltipHeight > height) {
        tooltipY = my - tooltipHeight - 15;
      }
      
      d3.select(".scene3-tooltip")
        .style("left", tooltipX + "px")
        .style("top", tooltipY + "px");
    })
    .on("mouseout", function(event, d) {
      d3.select(this)
        .transition()
        .duration(200)
        .attr("stroke", "#fff")
        .attr("stroke-width", 1.2)
        .attr("opacity", 0.8)
        .attr("r", 8);
      d3.selectAll(".scene3-tooltip").remove();
    });

  const refLineData = [];
  const xDomain = x.domain();
  for (let pop = xDomain[0]; pop <= xDomain[1]; pop *= 1.5) {
    const casesFor1Percent = pop * 0.01;
    if (casesFor1Percent >= y.domain()[0] && casesFor1Percent <= y.domain()[1]) {
      refLineData.push({population: pop, cases: casesFor1Percent});
    }
  }
  
  if (refLineData.length > 1) {
    const line = d3.line()
      .x(d => x(d.population))
      .y(d => y(d.cases));
      
    svg.append("path")
      .datum(refLineData)
      .attr("d", line)
      .attr("stroke", "#999")
      .attr("stroke-width", 1.5)
      .attr("stroke-dasharray", "5,5")
      .attr("opacity", 0.6);
      
    svg.append("text")
      .attr("x", x(refLineData[Math.floor(refLineData.length/2)].population))
      .attr("y", y(refLineData[Math.floor(refLineData.length/2)].cases) - 8)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px")
      .attr("fill", "#666")
      .text("1% infection rate");
  }

  const legendData = Array.from(new Set(countryStats.map(d => d.continent)));
  const legend = svg.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(${width - margin.right + 10}, ${margin.top + 20})`);
  
  legend.append("text")
    .attr("x", 0)
    .attr("y", -10)
    .attr("font-size", "14px")
    .attr("font-weight", "700")
    .attr("fill", "#223")
    .text("Continents");
    
  legend.selectAll(".scene3-legend")
    .data(legendData)
    .enter().append("g")
    .attr("class", "scene3-legend")
    .attr("transform", (d, i) => `translate(0, ${i * 25})`)
    .each(function(d) {
      d3.select(this).append("circle")
        .attr("cx", 8).attr("cy", 0).attr("r", 7)
        .attr("fill", continentColors(d))
        .attr("stroke", "#fff")
        .attr("stroke-width", 1);
      d3.select(this).append("text")
        .attr("x", 20).attr("y", 4)
        .attr("font-size", 13)
        .attr("font-weight", 500)
        .attr("fill", "#333")
        .text(d);
    });

  showAnnotation(
    `Each dot is a country, colored by continent. <br>
    <b>X-axis:</b> Population (log scale). <b>Y-axis:</b> Total COVID-19 cases (log scale). <br>
    <b>Hover a dot</b> to see country, continent, population, cases, cases per million, and share of global COVID cases.`
  );
}



function scene4_explore() {
  const svg = d3.select("#vis"),
    width=1100, height=640, margin={top:80, right:200, bottom:100, left:130};
  
  if (!window.scene4State) {
    window.scene4State = {
      viewLevel: 'continents',
      selectedContinent: null,
      timeRange: 'all',
      showMode: 'absolute',
      scaleType: 'linear',
      highlightedLine: null,
      customTimeRange: null,
      isTimeZoomed: false,
      customValueRange: null,
      isValueZoomed: false
    };
  }
  
  let state = window.scene4State;
  
  if (!data || data.length === 0) {
    svg.append("text")
      .attr("x", width/2)
      .attr("y", height/2)
      .attr("text-anchor", "middle")
      .attr("font-size", "18px")
      .attr("fill", "#666")
      .text("Data not loaded");
    showAnnotation("Data is not available. Please ensure the CSV file is loaded correctly.");
    return;
  }
  
  let timeSeriesData = prepareTimeSeriesData(state);
  
  if (!timeSeriesData || timeSeriesData.length === 0) {
    svg.append("text")
      .attr("x", width/2)
      .attr("y", height/2)
      .attr("text-anchor", "middle")
      .attr("font-size", "18px")
      .attr("fill", "#666")
      .text("No time series data available");
    return;
  }
  
  const allDates = timeSeriesData.flatMap(d => d.values.map(v => v.date));
  const allValues = timeSeriesData.flatMap(d => d.values.map(v => v.value));
  
  const xScale = d3.scaleTime()
    .domain(d3.extent(allDates))
    .range([margin.left, width - margin.right]);
    
  let yScale;
  const maxValue = d3.max(allValues);
  const minValue = d3.min(allValues.filter(v => v > 0)) || 1;
  
  let domainMin, domainMax;
  if (state.isValueZoomed && state.customValueRange) {
    domainMin = state.customValueRange.min;
    domainMax = state.customValueRange.max;
  } else {
    domainMin = state.scaleType === 'log' ? Math.max(minValue, 1) : 0;
    domainMax = maxValue * 1.1;
  }
  
  switch(state.scaleType) {
    case 'log':
      yScale = d3.scaleLog()
        .domain([Math.max(domainMin, 1), domainMax])
        .nice()
        .range([height - margin.bottom, margin.top]);
      break;
    case 'sqrt':
      yScale = d3.scalePow().exponent(0.5)
        .domain([Math.max(domainMin, 0), domainMax])
        .nice()
        .range([height - margin.bottom, margin.top]);
      break;
    default:
      yScale = d3.scaleLinear()
        .domain([Math.max(domainMin, 0), domainMax])
        .nice()
        .range([height - margin.bottom, margin.top]);
  }
    
  svg.append("g")
    .attr("class", "grid")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(xScale)
      .ticks(8)
      .tickSize(-(height - margin.top - margin.bottom))
      .tickFormat(""))
    .selectAll("line")
    .attr("stroke", "#f0f0f0")
    .attr("stroke-opacity", 0.7);

  svg.append("g")
    .attr("class", "grid")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(yScale)
      .ticks(8)
      .tickSize(-(width - margin.left - margin.right))
      .tickFormat(""))
    .selectAll("line")
    .attr("stroke", "#f0f0f0")
    .attr("stroke-opacity", 0.7);
    
  svg.append("g")
    .attr("class", "x-axis")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(xScale).tickFormat(d3.timeFormat("%b %Y")))
    .selectAll("text")
    .style("font-size", "11px")
    .style("fill", "#586069");
    
  svg.append("g")
    .attr("class", "y-axis")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(yScale).tickFormat(d => {

      return formatAxisValue(d);
    }))
    .selectAll("text")
    .style("font-size", "11px")
    .style("fill", "#586069");
    
  svg.selectAll(".x-axis path, .y-axis path")
    .style("stroke", "#d1d5da")
    .style("stroke-width", 1);
    
  svg.selectAll(".x-axis .tick line, .y-axis .tick line")
    .style("stroke", "#d1d5da")
    .style("stroke-width", 1);
    
  svg.append("text")
    .attr("x", width/2)
    .attr("y", height - 25)
    .attr("text-anchor", "middle")
    .attr("font-size", "16px")
    .attr("font-weight", "700")
    .text("Time (Weeks)");
    
  svg.append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -height/2)
    .attr("y", 40)
    .attr("text-anchor", "middle")
    .attr("font-size", "16px")
    .attr("font-weight", "700")
    .text(getYAxisLabel(state.showMode, state.viewLevel, state.scaleType));
    
  const line = d3.line()
    .x(d => xScale(d.date))
    .y(d => yScale(d.value))
    .curve(d3.curveCatmullRom.alpha(0.5));
    
  const trendLines = svg.selectAll(".trend-line")
    .data(timeSeriesData)
    .enter()
    .append("g")
    .attr("class", "trend-line-group");

  trendLines.append("path")
    .attr("class", "trend-line")
    .attr("d", d => line(d.values))
    .attr("stroke", d => continentColors(d.name))
    .attr("stroke-width", state.viewLevel === 'continents' ? 3.5 : 3.5)
    .attr("fill", "none")
    .attr("opacity", 0.85)
    .attr("stroke-dasharray", (d, i) => {
      if (state.viewLevel === 'countries') {
        const patterns = [
          "none",           
          "8,4",
          "4,4",
          "2,3",
        ];
        return patterns[i % patterns.length];
      }
      return "none";
    })
    .attr("stroke-linecap", "round")
    .attr("stroke-linejoin", "round")
    .style("filter", "drop-shadow(0 1px 3px rgba(0,0,0,0.15))");

  trendLines.append("path")
    .attr("class", "trend-line-hover")
    .attr("d", d => line(d.values))
    .attr("stroke", "transparent")
    .attr("stroke-width", state.viewLevel === 'countries' ? 12 : 8)
    .attr("fill", "none")
    .style("cursor", state.viewLevel === 'continents' ? "pointer" : "default")
    .on("click", function(event, d) {
      if (state.viewLevel === 'continents') {
        drillDownToContinent(d.name);
      }
    })
    .on("mouseover", function(event, d) {
      d3.selectAll(".trend-line")
        .transition().duration(150)
        .attr("opacity", 0.25)
        .style("filter", "none");
      
      d3.select(this.parentNode).select(".trend-line")
        .transition().duration(150)
        .attr("stroke-width", 5.5)
        .attr("opacity", 1)
        .style("filter", "drop-shadow(0 2px 4px rgba(0,0,0,0.2))");
        
      svg.append("path")
        .attr("class", "trend-line-glow")
        .attr("d", line(d.values))
        .attr("stroke", continentColors(d.name))
        .attr("stroke-width", state.viewLevel === 'continents' ? 8 : 7)
        .attr("fill", "none")
        .attr("opacity", 0.3)
        .attr("stroke-linecap", "round")
        .style("pointer-events", "none");
        
      showLineTooltip(event, d);
    })
    .on("mouseout", function() {
      d3.selectAll(".trend-line")
        .transition().duration(150)
        .attr("stroke-width", 3.5)
        .attr("opacity", 0.85)
        .style("filter", "drop-shadow(0 1px 3px rgba(0,0,0,0.15))");
        
      d3.selectAll(".trend-line-glow").remove();
      d3.selectAll(".line-tooltip").remove();
    });
    
  addMouseSelection(svg, xScale, yScale, state, width, height, margin);
    
  addInteractiveLegend(timeSeriesData, state);
  
  addTimeSeriesControls(state);
  
  updateAnnotation(state, timeSeriesData.length);
}



function showLineTooltip(event, lineData) {
  const [mouseX, mouseY] = d3.pointer(event);
  
  const values = lineData.values.map(d => d.value);
  const totalCases = d3.sum(values);
  const maxCases = d3.max(values);
  const maxWeek = lineData.values.find(d => d.value === maxCases);
  const avgCases = d3.mean(values);
  
  const firstQuarter = d3.mean(values.slice(0, Math.floor(values.length / 4)));
  const lastQuarter = d3.mean(values.slice(-Math.floor(values.length / 4)));
  const trendDirection = lastQuarter > firstQuarter ? "↗ Increasing" : "↘ Decreasing";
  const trendPercent = Math.abs(((lastQuarter - firstQuarter) / firstQuarter) * 100).toFixed(1);
  
  const population = maxWeek.rawData?.population || 0;
  const casesPerMillion = population > 0 ? (totalCases / population * 1000000).toFixed(0) : "N/A";
  
  const peakDate = maxWeek.date ? d3.timeFormat("%b %d, %Y")(maxWeek.date) : "Unknown";
  const timeRange = lineData.values.length;
  
  const tooltipWidth = 280;
  const tooltipHeight = 200;
  let left = mouseX + 15;
  let top = mouseY - 10;
  
  if (left + tooltipWidth > window.innerWidth - 50) {
    left = mouseX - tooltipWidth - 15;
  }
  if (top + tooltipHeight > window.innerHeight - 50) {
    top = mouseY - tooltipHeight + 10;
  }
  
  d3.select("#vis-container")
    .append("div")
    .attr("class", "line-tooltip")
    .style("position", "absolute")
    .style("left", left + "px")
    .style("top", top + "px")
    .style("background", "#ffffff")
    .style("border", "2px solid #d4a574")
    .style("border-radius", "8px")
    .style("padding", "12px 16px")
    .style("font-size", "0.85em")
    .style("line-height", "1.4")
    .style("pointer-events", "none")
    .style("box-shadow", "0 4px 12px rgba(0,0,0,0.15)")
    .style("max-width", "270px")
    .style("z-index", "1000")
    .html(`
      <div style="border-bottom: 1px solid #ddd; padding-bottom: 6px; margin-bottom: 8px;">
        <b style="font-size: 1.1em; color: #2c5aa0;">${lineData.name}</b>
        <br><span style="color: #666; font-size: 0.9em;">${lineData.type === 'continent' ? 'Continent' : 'Country'}</span>
      </div>
      
      <div style="margin-bottom: 8px;">
        <b>Statistics:</b><br>
        <span style="color: #333;">Total cases: <b>${formatAxisValue(totalCases)}</b></span><br>
        <span style="color: #333;">Average/week: <b>${formatAxisValue(Math.round(avgCases))}</b></span><br>
        <span style="color: #333;">Peak cases: <b>${formatAxisValue(Math.round(maxCases))}</b></span>
      </div>
      
      ${population > 0 ? `
      <div style="margin-bottom: 8px;">
        <b>Population Impact:</b><br>
        <span style="color: #333;">Population: <b>${formatAxisValue(population)}</b></span><br>
        <span style="color: #333;">Cases per million: <b>${casesPerMillion}</b></span>
      </div>
      ` : ''}
      
      <div style="margin-bottom: 8px;">
        <b>Trend Analysis:</b><br>
        <span style="color: ${trendDirection.includes('↗') ? '#d63384' : '#198754'};">
          ${trendDirection} (${trendPercent}%)
        </span><br>
        <span style="color: #666; font-size: 0.85em;">Peak: ${peakDate}</span>
      </div>
      
      ${lineData.type === 'continent' ? 
        '<div style="background: #e7f3ff; padding: 6px; border-radius: 4px; font-style: italic; font-size: 0.8em; color: #0969da;">Click line to explore countries</div>' :
        ''
      }
    `);
}

function addInteractiveLegend(timeSeriesData, state) {
  const legend = d3.select("#vis").append("g")
    .attr("class", "interactive-legend")
    .attr("transform", `translate(${1100 - 185}, ${150})`);
    
  const legendBg = legend.append("rect")
    .attr("x", -10)
    .attr("y", -25)
    .attr("width", 190)
    .attr("height", Math.max(timeSeriesData.length * 22 + 50, 100))
    .attr("fill", "#fafbfc")
    .attr("stroke", "#e1e4e8")
    .attr("stroke-width", 1)
    .attr("rx", 6)
    .attr("opacity", 0.95);
    
  legend.append("text")
    .attr("x", 0)
    .attr("y", -8)
    .attr("font-size", "13px")
    .attr("font-weight", "600")
    .attr("fill", "#24292f")
    .text(state.viewLevel === 'continents' ? 'Continents' : `${state.selectedContinent} Countries`);
    
  legend.append("text")
    .attr("x", 0)
    .attr("y", 8)
    .attr("font-size", "10px")
    .attr("fill", "#656d76")
    .text(state.viewLevel === 'continents' ? 'Click to drill down' : 'Hover for details');
    
  const legendItems = legend.selectAll(".legend-item")
    .data(timeSeriesData)
    .enter()
    .append("g")
    .attr("class", "legend-item")
    .attr("transform", (d, i) => `translate(0, ${i * 20 + 25})`)
    .style("cursor", state.viewLevel === 'continents' ? "pointer" : "default");
    
  legendItems.append("rect")
    .attr("x", -5)
    .attr("y", -8)
    .attr("width", 175)
    .attr("height", 16)
    .attr("fill", "transparent")
    .attr("rx", 3);
    
  legendItems.append("line")
    .attr("x1", 0)
    .attr("x2", 16)
    .attr("y1", 0)
    .attr("y2", 0)
    .attr("stroke", d => continentColors(d.name))
    .attr("stroke-width", 3)
    .attr("stroke-linecap", "round")
    .attr("stroke-dasharray", (d, i) => {
      if (state.viewLevel === 'countries') {
        const patterns = [
          "none",
          "8,4",
          "4,4",
          "2,3",
        ];
        return patterns[i % patterns.length];
      }
      return "none";
    });
    
  legendItems.append("text")
    .attr("x", 22)
    .attr("y", 3)
    .attr("font-size", "10px")
    .attr("font-weight", "500")
    .text(d => d.name.length > 14 ? d.name.substring(0, 14) + '...' : d.name)
    .attr("fill", "#24292f");
    
  if (state.viewLevel === 'continents') {
    legendItems.on("click", function(event, d) {
      drillDownToContinent(d.name);
    });
    
    legendItems.on("mouseover", function(d, i) {
      d3.select(this).select("rect").attr("fill", "#f6f8fa");
      d3.select(this).select("text").attr("fill", "#0969da");
      d3.select(this).select("line").attr("stroke-width", 4);
    });
    
    legendItems.on("mouseout", function() {
      d3.select(this).select("rect").attr("fill", "transparent");
      d3.select(this).select("text").attr("fill", "#24292f");
      d3.select(this).select("line").attr("stroke-width", 3);
    });
  } else {
    legendItems.on("click", function(event, d) {
      if (state.highlightedLine === d.name) {
        state.highlightedLine = null;
        d3.selectAll(".trend-line")
          .transition().duration(300)
          .attr("opacity", 0.85)
          .attr("stroke-width", 3.5);
        
        d3.selectAll(".legend-item").select("rect").attr("fill", "transparent");
        d3.selectAll(".legend-item").select("text").attr("fill", "#24292f").attr("font-weight", "500");
      } else {
        state.highlightedLine = d.name;
        
        d3.selectAll(".trend-line")
          .transition().duration(300)
          .attr("opacity", 0.15)
          .attr("stroke-width", 3.5);
        
        d3.selectAll(".trend-line")
          .filter(function(lineData) { return lineData.name === d.name; })
          .transition().duration(300)
          .attr("opacity", 1)
          .attr("stroke-width", 5);
        
        d3.selectAll(".legend-item").select("rect").attr("fill", "transparent");
        d3.selectAll(".legend-item").select("text").attr("fill", "#24292f").attr("font-weight", "500");
        
        d3.select(this).select("rect").attr("fill", "#e3f2fd");
        d3.select(this).select("text").attr("fill", "#1976d2").attr("font-weight", "600");
      }
    });
    
    legendItems.on("mouseover", function() {
      if (state.highlightedLine !== d3.select(this).datum().name) {
        d3.select(this).select("rect").attr("fill", "#f6f8fa");
        d3.select(this).select("line").attr("stroke-width", 4);
      }
    });
    
    legendItems.on("mouseout", function() {
      if (state.highlightedLine !== d3.select(this).datum().name) {
        d3.select(this).select("rect").attr("fill", "transparent");
        d3.select(this).select("line").attr("stroke-width", 3);
      }
    });
  }
}

function addMouseSelection(svg, xScale, yScale, state, width, height, margin) {
  let isSelecting = false;
  let startPoint = null;
  let selectionRect = null;
  let isDragging = false;
  let selectionModeActive = false;
  
  let shiftPressed = false;
  
  d3.select("body").on("keydown.selection", function(event) {
    if (event.key === "Shift") {
      shiftPressed = true;
      overlay.style("pointer-events", "all").style("cursor", "crosshair");
    } else if (event.key === "Escape") {
      if (isSelecting) {
        svg.selectAll(".selection-rect").remove();
        isSelecting = false;
        startPoint = null;
        selectionRect = null;
      }
      shiftPressed = false;
      overlay.style("pointer-events", "none").style("cursor", "default");
    }
  });
  
  d3.select("body").on("keyup.selection", function(event) {
    if (event.key === "Shift") {
      shiftPressed = false;
      if (!isSelecting) {
        overlay.style("pointer-events", "none").style("cursor", "default");
      }
    }
  });
  
  const overlay = svg.append("rect")
    .attr("class", "selection-overlay")
    .attr("x", margin.left)
    .attr("y", margin.top)
    .attr("width", width - margin.left - margin.right)
    .attr("height", height - margin.top - margin.bottom)
    .attr("fill", "transparent")
    .style("pointer-events", "none")
    .style("cursor", "default");
    
  overlay.on("mousedown", function(event) {
    if (event.button !== 0 || !shiftPressed) return;
    
    isSelecting = true;
    const [x, y] = d3.pointer(event);
    startPoint = [x, y];
    
    svg.selectAll(".selection-rect").remove();
    
    selectionRect = svg.append("rect")
      .attr("class", "selection-rect")
      .attr("x", x)
      .attr("y", y)
      .attr("width", 0)
      .attr("height", 0)
      .attr("fill", "rgba(70, 111, 188, 0.1)")
      .attr("stroke", "#366fbc")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "5,3")
      .style("pointer-events", "none")
      .style("opacity", 0.9);
    
    event.preventDefault();
  });
  
  overlay.on("mousemove", function(event) {
    if (!isSelecting || !startPoint || !selectionRect) return;
    
    const [currentX, currentY] = d3.pointer(event);
    
    const x = Math.min(startPoint[0], currentX);
    const y = Math.min(startPoint[1], currentY);
    const width = Math.abs(currentX - startPoint[0]);
    const height = Math.abs(currentY - startPoint[1]);
    
    selectionRect
      .attr("x", x)
      .attr("y", y)
      .attr("width", width)
      .attr("height", height);
  });
  
  overlay.on("mouseup", function(event) {
    if (!isSelecting || !startPoint || !selectionRect) return;
    
    const [endX, endY] = d3.pointer(event);
    
    const x1 = Math.min(startPoint[0], endX);
    const x2 = Math.max(startPoint[0], endX);
    const y1 = Math.min(startPoint[1], endY);
    const y2 = Math.max(startPoint[1], endY);
    
    const minSelectionSize = 10;
    if (Math.abs(x2 - x1) > minSelectionSize && Math.abs(y2 - y1) > minSelectionSize) {
      const startTime = xScale.invert(x1);
      const endTime = xScale.invert(x2);
      
      const minValue = yScale.invert(y2);
      const maxValue = yScale.invert(y1);
      
      applyMouseSelection(startTime, endTime, minValue, maxValue, state);
    }
    
    svg.selectAll(".selection-rect").remove();
    isSelecting = false;
    startPoint = null;
    selectionRect = null;
    
    if (!shiftPressed) {
      overlay.style("pointer-events", "none").style("cursor", "default");
    }
  });
  
  overlay.on("contextmenu", function(event) {
    event.preventDefault();
  });
}

function applyMouseSelection(startTime, endTime, minValue, maxValue, state) {
  window.scene4State.customTimeRange = {
    start: startTime,
    end: endTime
  };
  window.scene4State.isTimeZoomed = true;
  
  window.scene4State.customValueRange = {
    min: Math.max(minValue, 0),
    max: maxValue
  };
  window.scene4State.isValueZoomed = true;
  
  renderScene();
}

function addTimeSeriesControls(state) {
  d3.select("#timePeriodSelect").on("change", function() {
    window.scene4State.timeRange = this.value;
    window.scene4State.isTimeZoomed = false;
    renderScene();
  });
  
  d3.select("#viewModeSelect").on("change", function() {
    window.scene4State.showMode = this.value;
    renderScene();
  });
  
  d3.select("#scaleTypeSelect").on("change", function() {
    window.scene4State.scaleType = this.value;
    renderScene();
  });
  
  d3.select("#resetTimeZoom").on("click", function() {
    window.scene4State.customTimeRange = null;
    window.scene4State.isTimeZoomed = false;
    window.scene4State.customValueRange = null;
    window.scene4State.isValueZoomed = false;
    renderScene();
  });
  
  d3.select("#continentSelect").on("change", function() {
    const selectedContinent = this.value;
    if (selectedContinent === 'All') {
      window.scene4State.viewLevel = 'continents';
      window.scene4State.selectedContinent = null;
    } else {
      window.scene4State.viewLevel = 'countries';
      window.scene4State.selectedContinent = selectedContinent;
    }
    renderScene();
  });
  
  d3.select("#scaleTypeSelect").property("value", state.scaleType);
  d3.select("#viewModeSelect").property("value", state.showMode);
  
  const timePeriodSelect = d3.select("#timePeriodSelect");
  if (state.isTimeZoomed) {
    timePeriodSelect.property("disabled", true)
      .style("opacity", 0.5)
      .style("cursor", "not-allowed");
  } else {
    timePeriodSelect.property("disabled", false)
      .property("value", state.timeRange)
      .style("opacity", 1)
      .style("cursor", "pointer");
  }
  
  const breadcrumbDisplay = d3.select("#breadcrumbDisplay");
  const resetBtn = d3.select("#resetViewBtn");
  
  if (state.viewLevel === 'continents') {
    d3.select("#continentSelect").property("value", "All");
    breadcrumbDisplay.text("Click continent lines to drill down to countries. Hold Shift + drag on chart to zoom into time/value ranges. In country view, click legend items to highlight lines.");
    resetBtn.style("display", "none");
  } else {
    d3.select("#continentSelect").property("value", state.selectedContinent);
    breadcrumbDisplay.text(`Viewing ${state.selectedContinent} countries. Click legend items to highlight specific lines. Hold Shift + drag on chart to zoom into time/value ranges.`);
    resetBtn.style("display", "inline-block");
  }
}

function updateAnnotation(state, dataCount) {
  let viewDescription = state.viewLevel === 'continents' ? 
    'continent trends' : `top ${dataCount} countries in ${state.selectedContinent}`;
    
  let modeDescription = state.showMode === 'absolute' ? 'absolute cases' :
                       state.showMode === 'per_capita' ? 'cases per million' : 'percentage of total';
  
  let zoomDescription = '';
  if (state.isTimeZoomed || state.isValueZoomed) {
    zoomDescription = '<br><b>Zoom Active:</b> ';
    const zoomTypes = [];
    if (state.isTimeZoomed) zoomTypes.push('time range');
    if (state.isValueZoomed) zoomTypes.push('value range');
    zoomDescription += zoomTypes.join(' & ') + ' | Use Reset button to return to full view';
  }
                       
  showAnnotation(`
    <b>Time Series View:</b> Showing ${dataCount} ${viewDescription} over time<br>
    <b>Display mode:</b> ${modeDescription} | <b>Time range:</b> ${getTimeRangeLabel(state.timeRange)}<br>
    <b>Interaction:</b> ${state.viewLevel === 'continents' ? 'Click continent lines to drill down to countries' : 'Use continent dropdown to return to continent view'}
    ${state.viewLevel === 'countries' ? '<br><b>Highlighting:</b> Click legend items to highlight specific country lines' : ''}
    <br><b>Zoom:</b> Hold Shift + drag rectangle on chart to zoom into time & value ranges | Use Reset button to clear zoom${zoomDescription}
  `);
}

window.drillUpToAll = drillUpToAll;
d3.select("#nextBtn").on("click", function() { 
  if(sceneIdx < scenes.length-1) {
    sceneIdx++; 
    renderScene(); 
  }
});