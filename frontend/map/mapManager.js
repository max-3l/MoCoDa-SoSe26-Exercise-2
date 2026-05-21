const stationPolygonsSourceId = 'station-polygons';
const stationPolygonsLayerId = 'station-polygon-layer';
const selectedGeometrySourceId = 'selected-apartment-geometry';
const selectedGeometryFillLayerId = 'selected-apartment-geometry-fill';
const selectedGeometryLineLayerId = 'selected-apartment-geometry-line';
const selectedGeometryPointLayerId = 'selected-apartment-geometry-point';
const streetStatisticsSourceId = 'street-statistics';
const streetStatisticsLayerId = 'street-statistics-layer';
const latestUpdateBoundsSourceId = 'latest-update-bounds';
const latestUpdateBoundsLineLayerId = 'latest-update-bounds-line';
const apartmentsSourceId = 'apartments';
const apartmentsLayerId = 'apartments-layer';

const boundsToGeojson = (bounds) => {
    const southWest = bounds[0];
    const northEast = bounds[1];

    return {
        type: 'Feature',
        geometry: {
            type: 'Polygon',
            coordinates: [[
                [southWest[0], southWest[1]],
                [northEast[0], southWest[1]],
                [northEast[0], northEast[1]],
                [southWest[0], northEast[1]],
                [southWest[0], southWest[1]]
            ]]
        },
        properties: {}
    };
};

const buildStreetColorExpression = (streetStatsGeojson) => {
    const counts = streetStatsGeojson.features
        .map((feature) => Number(feature?.properties?.count ?? 0))
        .filter((count) => Number.isFinite(count) && count >= 0);

    const maxCount = counts.length > 0 ? Math.max(...counts) : 0;
    const midCount = maxCount > 0 ? maxCount / 2 : 1;
    const topCount = maxCount > 0 ? maxCount : 2;

    return [
        'interpolate', ['linear'], ['coalesce', ['to-number', ['get', 'count']], 0],
        0, '#22c55e',
        midCount, '#f59e0b',
        topCount, '#dc2626'
    ];
};

export const createMapManager = ({ maplibregl }) => {
    let map = null;
    let apartmentLayerInteractionsBound = false;

    const init = () => {
        map = new maplibregl.Map({
            container: 'map',
            style: 'https://tiles.openfreemap.org/styles/bright',
            center: [13.404954, 52.520008],
            zoom: 10
        });
        map.addControl(new maplibregl.NavigationControl());
        return map;
    };

    const textQueryMarkers = [];

    const displayTextQueryResults = (apartmentsGeojson) => {
        for (const marker of textQueryMarkers) {
            marker.remove();
        }
        textQueryMarkers.length = 0;

        for (const feature of apartmentsGeojson.features) {
            const el = document.createElement('div');
            el.innerHTML = '⭐';
            el.style.fontSize = '24px';
            el.style.cursor = 'pointer';
            
            const p = feature.properties;

            const popup = new maplibregl.Popup({ offset: 25 }).setHTML(`
                <div style="max-width: 200px;">
                    <h3 style="margin: 0 0 5px 0;">${p.title || 'Apartment ' + p.id || 'N/A'}</h3>
                    <p style="margin: 0;"><strong>Price:</strong> €${p.price || 'N/A'}</p>
                    <p style="margin: 0;"><strong>Rooms:</strong> ${p.rooms || 'N/A'}</p>
                    <p style="margin: 0;"><strong>Area:</strong> ${p.area || 'N/A'} sqm</p>
                    <p style="margin: 5px 0 0 0; font-size: 0.9em; color: #555;">${p.description || 'No description available.'}</p>
                </div>
            `);

            const marker = new maplibregl.Marker({ element: el })
                .setLngLat(feature.geometry.coordinates)
                .setPopup(popup)
                .addTo(map);
            textQueryMarkers.push(marker);
        }
    };


    const onLoad = (handler) => {
        map.on('load', handler);
    };

    const getBoundsArray = () => {
        return map.getBounds().toArray();
    };

    const updateLatestBoundsRectangle = (bounds) => {
        const rectangle = boundsToGeojson(bounds);

        if (!map.getSource(latestUpdateBoundsSourceId)) {
            map.addSource(latestUpdateBoundsSourceId, {
                type: 'geojson',
                data: rectangle
            });

            map.addLayer({
                id: latestUpdateBoundsLineLayerId,
                type: 'line',
                source: latestUpdateBoundsSourceId,
                paint: {
                    'line-color': '#22c55e',
                    'line-width': 2
                }
            });
            return;
        }

        map.getSource(latestUpdateBoundsSourceId).setData(rectangle);
    };

    const setLatestBoundsVisibility = (visible) => {
        if (!map.getLayer(latestUpdateBoundsLineLayerId)) {
            return;
        }

        map.setLayoutProperty(latestUpdateBoundsLineLayerId, 'visibility', visible ? 'visible' : 'none');
    };

    const setStreetStatisticsVisibility = (visible) => {
        if (!map.getLayer(streetStatisticsLayerId)) {
            return;
        }

        map.setLayoutProperty(streetStatisticsLayerId, 'visibility', visible ? 'visible' : 'none');
    };

    const updateStreetStatistics = (streetStatsGeojson) => {
        if (map.getSource(streetStatisticsSourceId)) {
            map.getSource(streetStatisticsSourceId).setData(streetStatsGeojson);
        } else {
            map.addSource(streetStatisticsSourceId, {
                type: 'geojson',
                data: streetStatsGeojson
            });
            map.addLayer({
                id: streetStatisticsLayerId,
                type: 'line',
                source: streetStatisticsSourceId,
                paint: {
                    'line-color': buildStreetColorExpression(streetStatsGeojson),
                    'line-width': [
                        'interpolate', ['linear'], ['coalesce', ['to-number', ['get', 'count']], 0],
                        0, 1.5,
                        10, 2.2,
                        30, 3.6
                    ],
                    'line-opacity': 0.9
                }
            });
        }

        map.setPaintProperty(streetStatisticsLayerId, 'line-color', buildStreetColorExpression(streetStatsGeojson));
        setStreetStatisticsVisibility(true);
        bindStreetStatisticsLayerInteractions();
    };

    let streetStatisticsLayerInteractionsBound = false;

    const bindStreetStatisticsLayerInteractions = () => {
        if (streetStatisticsLayerInteractionsBound) {
            return;
        }

        streetStatisticsLayerInteractionsBound = true;

        map.on('click', streetStatisticsLayerId, (e) => {
            const feature = e.features[0];
            if (!feature) return;

            const p = feature.properties;
            const popupHTML = `
                <div style="max-width: 200px; padding: 5px;">
                    <h3 style="margin: 0 0 5px 0; font-size: 14px;">${p.name || 'Unknown Street'}</h3>
                    <p style="margin: 0; font-size: 13px;"><strong>Apartments:</strong> ${p.count || 0}</p>
                </div>
            `;

            new maplibregl.Popup()
                .setLngLat(e.lngLat)
                .setHTML(popupHTML)
                .addTo(map);
        });

        map.on('mouseenter', streetStatisticsLayerId, () => {
            map.getCanvas().style.cursor = 'pointer';
        });

        map.on('mouseleave', streetStatisticsLayerId, () => {
            map.getCanvas().style.cursor = '';
        });
    };

    const bindApartmentLayerInteractions = (onApartmentPointClick) => {
        if (apartmentLayerInteractionsBound) {
            return;
        }

        apartmentLayerInteractionsBound = true;

        map.on('click', apartmentsLayerId, onApartmentPointClick);

        map.on('mouseenter', apartmentsLayerId, () => {
            map.getCanvas().style.cursor = 'pointer';
        });

        map.on('mouseleave', apartmentsLayerId, () => {
            map.getCanvas().style.cursor = '';
        });
    };

    const displayApartments = (apartmentsGeojson, onApartmentPointClick) => {
        if (!map.getSource(apartmentsSourceId)) {
            map.addSource(apartmentsSourceId, {
                type: 'geojson',
                data: apartmentsGeojson
            });
            map.addLayer({
                id: apartmentsLayerId,
                type: 'circle',
                source: apartmentsSourceId,
                paint: {
                    'circle-radius': 6,
                    'circle-color': '#007cbf',
                    'circle-stroke-width': 1,
                    'circle-stroke-color': '#fff'
                }
            });
            bindApartmentLayerInteractions(onApartmentPointClick);
            return;
        }

        map.getSource(apartmentsSourceId).setData(apartmentsGeojson);
    };

    const setApartmentsVisibility = (visible) => {
        if (!map.getLayer(apartmentsLayerId)) {
            return;
        }
        map.setLayoutProperty(apartmentsLayerId, 'visibility', visible ? 'visible' : 'none');
    };

    const ensureSelectedGeometryLayers = () => {
        if (!map.getSource(selectedGeometrySourceId)) {
            map.addSource(selectedGeometrySourceId, {
                type: 'geojson',
                data: {
                    type: 'FeatureCollection',
                    features: []
                }
            });
        }

        if (!map.getLayer(selectedGeometryFillLayerId)) {
            map.addLayer({
                id: selectedGeometryFillLayerId,
                type: 'fill',
                source: selectedGeometrySourceId,
                filter: ['any', ['==', ['geometry-type'], 'Polygon'], ['==', ['geometry-type'], 'MultiPolygon']],
                paint: {
                    'fill-color': '#ef4444',
                    'fill-opacity': 0.24
                }
            });
        }

        if (!map.getLayer(selectedGeometryLineLayerId)) {
            map.addLayer({
                id: selectedGeometryLineLayerId,
                type: 'line',
                source: selectedGeometrySourceId,
                filter: ['any', ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'MultiLineString'], ['==', ['geometry-type'], 'Polygon'], ['==', ['geometry-type'], 'MultiPolygon']],
                paint: {
                    'line-color': '#b91c1c',
                    'line-width': 3
                }
            });
        }

        if (!map.getLayer(selectedGeometryPointLayerId)) {
            map.addLayer({
                id: selectedGeometryPointLayerId,
                type: 'circle',
                source: selectedGeometrySourceId,
                filter: ['any', ['==', ['geometry-type'], 'Point'], ['==', ['geometry-type'], 'MultiPoint']],
                paint: {
                    'circle-radius': 8,
                    'circle-color': '#dc2626',
                    'circle-stroke-width': 2,
                    'circle-stroke-color': '#ffffff'
                }
            });
        }
    };

    const highlightExactGeometry = (geometryFeature) => {
        ensureSelectedGeometryLayers();
        const source = map.getSource(selectedGeometrySourceId);

        source.setData({
            type: 'FeatureCollection',
            features: [geometryFeature]
        });
    };

    const updateStationPolygons = (filteredStationPolygons) => {
        if (map.getSource(stationPolygonsSourceId)) {
            map.getSource(stationPolygonsSourceId).setData(filteredStationPolygons);
            return;
        }

        map.addSource(stationPolygonsSourceId, {
            type: 'geojson',
            data: filteredStationPolygons
        });
        map.addLayer({
            id: stationPolygonsLayerId,
            type: 'fill',
            source: stationPolygonsSourceId,
            paint: {
                'fill-color': '#f59e0b',
                'fill-opacity': 0.4
            }
        });
    };

    const setStationPolygonsVisibility = (visible) => {
        if (!map.getLayer(stationPolygonsLayerId)) {
            return;
        }

        map.setLayoutProperty(stationPolygonsLayerId, 'visibility', visible ? 'visible' : 'none');
    };

    return {
        init,
        onLoad,
        getBoundsArray,
        updateLatestBoundsRectangle,
        setLatestBoundsVisibility,
        setStreetStatisticsVisibility,
        updateStreetStatistics,
        displayApartments,
        highlightExactGeometry,
        updateStationPolygons,
        setStationPolygonsVisibility,
        displayTextQueryResults,
        setApartmentsVisibility
    };
};
