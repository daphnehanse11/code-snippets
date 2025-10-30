import React, { useState, useEffect } from "react";
import Plot from "react-plotly.js";
import { formatCurrency } from "../../../lang/format"; // Adjust path as needed

/**
 * Interactive map showing SNAP benefits by congressional district
 *
 * This component displays a choropleth map of US congressional districts
 * colored by total SNAP benefits, with hover interactions showing details.
 */
export default function SNAPDistrictMap(props) {
  const { metadata, mobile } = props;
  const [geoJSON, setGeoJSON] = useState(null);
  const [snapData, setSnapData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadData() {
      try {
        // Load GeoJSON
        const geoResponse = await fetch('/data/congressional_districts.geojson');
        const geoData = await geoResponse.json();

        // Load SNAP data
        const snapResponse = await fetch('/data/snap_by_congressional_district.csv');
        const snapText = await snapResponse.text();

        // Parse CSV
        const lines = snapText.trim().split('\n');
        const snapDataMap = {};

        for (let i = 1; i < lines.length; i++) {
          const values = lines[i].split(',');
          const geoid = values[0];
          const stateFips = values[1].padStart(2, '0');
          const cd = geoid.slice(stateFips.length).padStart(2, '0');
          const fullGeoid = stateFips + cd;

          snapDataMap[fullGeoid] = {
            geoid: geoid,
            stateFips: stateFips,
            districtNumber: cd,
            totalSnap: parseFloat(values[2])
          };
        }

        setGeoJSON(geoData);
        setSnapData(snapDataMap);
        setLoading(false);
      } catch (err) {
        console.error('Error loading map data:', err);
        setError(err.message);
        setLoading(false);
      }
    }

    loadData();
  }, []);

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '40px' }}>Loading map data...</div>;
  }

  if (error) {
    return <div style={{ textAlign: 'center', padding: '40px', color: '#e74c3c' }}>
      Error loading map: {error}
    </div>;
  }

  // Calculate statistics
  const totalBenefits = Object.values(snapData).reduce((sum, d) => sum + d.totalSnap, 0);
  const districtCount = Object.keys(snapData).length;
  const avgBenefits = totalBenefits / districtCount;

  // Prepare data for Plotly choropleth
  const locations = [];
  const z = [];
  const text = [];
  const customdata = [];

  geoJSON.features.forEach(feature => {
    const state = feature.properties.STATE.padStart(2, '0');
    const cd = feature.properties.CD.padStart(2, '0');
    const locId = state + cd;

    const snapInfo = snapData[locId];
    const benefits = snapInfo ? snapInfo.totalSnap : 0;

    locations.push(locId);
    z.push(benefits / 1e6); // Convert to millions for colorscale

    // Store district info for hover
    customdata.push({
      state: state,
      district: cd,
      benefits: benefits
    });

    // Build hover text
    const districtName = feature.properties.NAME
      ? `District ${feature.properties.NAME}`
      : `District ${cd}`;

    text.push(
      `${districtName}<br>` +
      `State FIPS: ${state}<br>` +
      `SNAP Benefits: $${(benefits / 1e6).toFixed(1)}M`
    );
  });

  // Add location IDs to GeoJSON features for matching
  geoJSON.features.forEach((feature, idx) => {
    feature.id = locations[idx];
  });

  const data = [{
    type: 'choropleth',
    geojson: geoJSON,
    locations: locations,
    z: z,
    text: text,
    featureidkey: 'id',
    locationmode: 'geojson-id',
    colorscale: [
      [0, '#f7fbff'],
      [0.2, '#deebf7'],
      [0.4, '#9ecae1'],
      [0.6, '#4292c6'],
      [0.8, '#2171b5'],
      [1, '#08519c']
    ],
    colorbar: {
      title: {
        text: 'SNAP Benefits<br>($M)',
        side: 'right'
      },
      thickness: 20,
      len: 0.7,
      outlinewidth: 0
    },
    hovertemplate: '%{text}<extra></extra>',
    marker: {
      line: {
        color: 'white',
        width: 0.5
      }
    }
  }];

  const layout = {
    geo: {
      scope: 'usa',
      projection: {
        type: 'albers usa'
      },
      showlakes: true,
      lakecolor: 'rgb(255, 255, 255)',
      bgcolor: 'rgba(0,0,0,0)'
    },
    title: {
      text: 'SNAP Benefits by Congressional District',
      font: {
        size: 20
      }
    },
    height: mobile ? 500 : 700,
    margin: mobile
      ? { t: 40, b: 0, l: 0, r: 0 }
      : { t: 60, b: 0, l: 0, r: 0 },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)'
  };

  const config = {
    responsive: true,
    displayModeBar: true,
    modeBarButtonsToRemove: ['select2d', 'lasso2d', 'pan2d', 'zoomIn2d', 'zoomOut2d'],
    displaylogo: false
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Statistics Cards */}
      <div style={{
        display: 'flex',
        gap: '20px',
        marginBottom: '30px',
        flexWrap: 'wrap'
      }}>
        <StatCard
          label="Total SNAP Benefits"
          value={`$${(totalBenefits / 1e9).toFixed(1)}B`}
        />
        <StatCard
          label="Congressional Districts"
          value={districtCount}
        />
        <StatCard
          label="Average per District"
          value={`$${(avgBenefits / 1e6).toFixed(0)}M`}
        />
      </div>

      {/* Map */}
      <Plot
        data={data}
        layout={layout}
        config={config}
        style={{ width: '100%' }}
      />
    </div>
  );
}

/**
 * Statistics card component
 */
function StatCard({ label, value }) {
  return (
    <div style={{
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      color: 'white',
      padding: '20px',
      borderRadius: '8px',
      flex: '1',
      minWidth: '200px'
    }}>
      <div style={{
        fontSize: '0.9em',
        opacity: 0.9,
        marginBottom: '5px'
      }}>
        {label}
      </div>
      <div style={{
        fontSize: '2em',
        fontWeight: 'bold'
      }}>
        {value}
      </div>
    </div>
  );
}
