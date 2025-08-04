function weekStringToDate(weekStr) {
  const [y, w] = weekStr.split('-W').map(Number);
  const simple = new Date(Date.UTC(y, 0, 1 + (w - 1) * 7));
  const dow = simple.getUTCDay();
  return new Date(simple.getTime() - (dow <= 4 ? dow - 1 : dow - 8) * 864e5);
}

function addWeekFields(data) {
  data.forEach(d => {
    const y = d.date.getUTCFullYear(),
          jan4 = new Date(Date.UTC(y,0,4)),
          week = Math.ceil((((d.date - jan4)/864e5) + jan4.getUTCDay()+1)/7)+1;
    d.week = `${y}-W${('0'+week).slice(-2)}`;
  });
}

function formatAxisValue(value) {
  if (value >= 1000000000) {
    const billions = value / 1000000000;
    return (billions % 1 === 0 ? billions.toFixed(0) : billions.toFixed(1)) + "B";
  } else if (value >= 1000000) {
    const millions = value / 1000000;
    return (millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1)) + "M";
  } else if (value >= 1000) {
    const thousands = value / 1000;
    return (thousands % 1 === 0 ? thousands.toFixed(0) : thousands.toFixed(1)) + "K";
  } else if (value >= 1) {
    return value.toFixed(0);
  } else if (value > 0) {
    return value.toFixed(1);
  } else {
    return "0";
  }
}

function getTimeFilteredData() {
  if (!data || data.length === 0) {
    return [];
  }
  
  switch(timePeriodFilter) {
    case 'latest':
      return data.filter(d => d.week === lastWeekStr);
    case 'last4':
      let allWeeks = Array.from(new Set(data.map(d => d.week))).sort();
      let last4Weeks = allWeeks.slice(-4);
      return data.filter(d => last4Weeks.includes(d.week));
    case 'last12':
      let allWeeks12 = Array.from(new Set(data.map(d => d.week))).sort();
      let last12Weeks = allWeeks12.slice(-12);
      return data.filter(d => last12Weeks.includes(d.week));
    case '2024':
      return data.filter(d => d.week && d.week.startsWith('2024'));
    case '2023':
      return data.filter(d => d.week && d.week.startsWith('2023'));
    case '2022':
      return data.filter(d => d.week && d.week.startsWith('2022'));
    case '2021':
      return data.filter(d => d.week && d.week.startsWith('2021'));
    case '2020':
      return data.filter(d => d.week && d.week.startsWith('2020'));
    default:
      return data.filter(d => d.week === lastWeekStr);
  }
}

function applySorting(countries, worldTot) {
  switch(sortFilter) {
    case 'cases_desc':
      return countries.sort((a,b) => d3.descending(a.new_cases, b.new_cases));
    case 'cases_asc':
      return countries.sort((a,b) => d3.ascending(a.new_cases, b.new_cases));
    case 'population_desc':
      return countries.sort((a,b) => d3.descending(a.population, b.population));
    case 'alpha':
      return countries.sort((a,b) => d3.ascending(a.location, b.location));
    default:
      return countries.sort((a,b) => d3.descending(a.new_cases, b.new_cases));
  }
}

function getTimePeriodLabel() {
  switch(timePeriodFilter) {
    case 'latest': return 'Latest Week';
    case 'last4': return 'Last 4 Weeks';
    case 'last12': return 'Last 12 Weeks';
    case '2024': return 'Year 2024';
    case '2023': return 'Year 2023';
    case '2022': return 'Year 2022';
    case '2021': return 'Year 2021';
    case '2020': return 'Year 2020';
    default: return 'Latest Week';
  }
}

function getYAxisLabel(showMode, viewLevel) {
  switch(showMode) {
    case 'per_capita':
      return 'Cases per Million People';
    case 'percentage':
      return '% of Total Cases';
    default:
      return 'New Cases (Weekly)';
  }
}

function getTimeRangeLabel(timeRange) {
  if (window.scene4State && window.scene4State.isTimeZoomed && window.scene4State.customTimeRange) {
    const start = d3.timeFormat("%b %Y")(window.scene4State.customTimeRange.start);
    const end = d3.timeFormat("%b %Y")(window.scene4State.customTimeRange.end);
    return `Custom: ${start} - ${end}`;
  }
  
  switch(timeRange) {
    case 'last52': return 'Last 52 weeks';
    case 'last12': return 'Last 12 weeks';
    case '2024': return 'Year 2024';
    case '2023': return 'Year 2023';
    case '2022': return 'Year 2022';
    case '2021': return 'Year 2021';
    case '2020': return 'Year 2020';
    default: return 'All available data';
  }
}

function showAnnotation(text) {
  d3.select("#annotations").html(`<div class="annotation">${text}</div>`);
}

function drillDownToContinent(continentName) {
  window.scene4State.viewLevel = 'countries';
  window.scene4State.selectedContinent = continentName;
  renderScene();
}

function drillUpToAll() {
  window.scene4State.viewLevel = 'continents';
  window.scene4State.selectedContinent = null;
  renderScene();
}

function prepareTimeSeriesData(state) {
  if (!data || data.length === 0) return [];
  
  let filteredData = data;
  
  if (state.isTimeZoomed && state.customTimeRange) {
    filteredData = data.filter(d => 
      d.date >= state.customTimeRange.start && d.date <= state.customTimeRange.end
    );
  } else if (state.timeRange !== 'all') {
    let allWeeks = Array.from(new Set(data.map(d => d.week))).sort();
    let weeksToShow;
    
    switch(state.timeRange) {
      case 'last52':
        weeksToShow = allWeeks.slice(-52);
        break;
      case 'last12':
        weeksToShow = allWeeks.slice(-12);
        break;
      case '2024':
        weeksToShow = allWeeks.filter(w => w.startsWith('2024'));
        break;
      case '2023':
        weeksToShow = allWeeks.filter(w => w.startsWith('2023'));
        break;
      case '2022':
        weeksToShow = allWeeks.filter(w => w.startsWith('2022'));
        break;
      case '2021':
        weeksToShow = allWeeks.filter(w => w.startsWith('2021'));
        break;
      case '2020':
        weeksToShow = allWeeks.filter(w => w.startsWith('2020'));
        break;
      default:
        weeksToShow = allWeeks;
    }
    
    filteredData = data.filter(d => weeksToShow.includes(d.week));
  }
  
  if (state.viewLevel === 'continents') {
    let continentData = d3.rollups(
      filteredData,
      v => {
        const totalCases = d3.sum(v, d => d.new_cases);
        const totalPopulation = d3.sum(v, d => d.population);
        return {
          cases: totalCases,
          population: totalPopulation
        };
      },
      d => d.continent,
      d => d.week
    );
    
    return continentData.map(([continent, weekData]) => {
      let values = weekData.map(([week, data]) => {
        const date = weekStringToDate(week);
        let value;
        
        switch(state.showMode) {
          case 'per_capita':
            value = data.population > 0 ? (data.cases / data.population) * 1000000 : 0;
            break;
          case 'percentage':
            const worldWeekTotal = d3.sum(filteredData.filter(d => d.week === week), d => d.new_cases);
            value = worldWeekTotal > 0 ? (data.cases / worldWeekTotal) * 100 : 0;
            break;
          default:
            value = data.cases;
        }
        
        return { date, value, week, rawData: data };
      }).sort((a, b) => a.date - b.date);
      
      return {
        name: continent,
        values: values,
        type: 'continent'
      };
    });
  } else {
    let countryData = d3.rollups(
      filteredData.filter(d => d.continent === state.selectedContinent),
      v => {
        const totalCases = d3.sum(v, d => d.new_cases);
        const avgPopulation = d3.mean(v, d => d.population);
        return {
          cases: totalCases,
          population: avgPopulation
        };
      },
      d => d.location,
      d => d.week
    );
    
    return countryData.map(([country, weekData]) => {
      let values = weekData.map(([week, data]) => {
        const date = weekStringToDate(week);
        let value;
        
        switch(state.showMode) {
          case 'per_capita':
            value = data.population > 0 ? (data.cases / data.population) * 1000000 : 0;
            break;
          case 'percentage':
            const continentWeekTotal = d3.sum(
              filteredData.filter(d => d.week === week && d.continent === state.selectedContinent), 
              d => d.new_cases
            );
            value = continentWeekTotal > 0 ? (data.cases / continentWeekTotal) * 100 : 0;
            break;
          default:
            value = data.cases;
        }
        
        return { date, value, week, rawData: data };
      }).sort((a, b) => a.date - b.date);
      
      return {
        name: country,
        values: values,
        type: 'country',
        totalCases: d3.sum(weekData, ([week, data]) => data.cases)
      };
    })
    .filter(d => d.totalCases > 0)
    .sort((a, b) => b.totalCases - a.totalCases)
    .slice(0, 25);
  }
}