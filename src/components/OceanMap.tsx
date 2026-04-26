import { useMemo, useState, useCallback } from "react";
import Map, { MapLayerMouseEvent, Popup } from "react-map-gl/maplibre";
import maplibregl from "maplibre-gl";
import { DeckGLOverlay } from "./DeckGLOverlay";
import { ScatterplotLayer, ColumnLayer } from "deck.gl";
import type { LiveStation } from "@/data/stations";
import "maplibre-gl/dist/maplibre-gl.css";

interface Props {
  stations: LiveStation[];
  pitch: number;
  showHeatmap: boolean;
}

export default function OceanMap({ stations, pitch, showHeatmap: _showHeatmap }: Props) {
  const [selectedInfo, setSelectedInfo] = useState<{ lat: number; lon: number; station?: LiveStation } | null>(null);

  const handleMapClick = useCallback(async (event: MapLayerMouseEvent) => {
    // If we clicked on a deck.gl object, it will be handled by the layer's onClick
    if (event.features && event.features.length > 0) return;

    const { lng, lat } = event.lngLat;
    
    // Find if we clicked very close to a station (fallback if layer click didn't catch it)
    const nearestStation = stations.find(s => 
      Math.sqrt(Math.pow(s.lat - lat, 2) + Math.pow(s.lon - lng, 2)) < 0.5
    );

    if (nearestStation) {
      setSelectedInfo({ lat, lon: lng, station: nearestStation });
      return;
    }

    // If no station nearby, fetch a prediction from the ML model
    try {
      const response = await fetch(`http://localhost:8000/predict?lat=${lat}&lon=${lng}`);
      if (!response.ok) throw new Error("Prediction failed");
      const prediction = await response.json();
      
      const category = prediction.status.toUpperCase() as LiveStation["category"];
      const color: [number, number, number] = prediction.status === "Low" ? [50, 200, 100] : prediction.status === "Moderate" ? [255, 140, 0] : [220, 50, 50];

      const apiStation: LiveStation = {
        name: `Inferred Point (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
        lat: lat,
        lon: lng,
        score: 100 - prediction.risk_score,
        risk: prediction.status + " Risk",
        riskPct: prediction.risk_score,
        radius: 30000,
        elevation: 1000,
        category,
        region: "Global Ocean",
        color,
      };

      setSelectedInfo({ lat, lon: lng, station: apiStation });
    } catch (error) {
      console.error("Prediction error:", error);
      // Fallback to static point if API fails
      setSelectedInfo({
        lat,
        lon: lng,
      });
    }
  }, [stations]);

  const onLayerClick = useCallback((info: { object?: LiveStation }) => {
    if (info.object) {
      setSelectedInfo({
        lat: info.object.lat,
        lon: info.object.lon,
        station: info.object
      });
      return true;
    }
    return false;
  }, []);

  const layers = useMemo(() => {
    const scatter = new ScatterplotLayer({
      id: "scatter",
      data: stations,
      getPosition: (d: LiveStation) => [d.lon, d.lat],
      getRadius: (d: LiveStation) => d.radius,
      getFillColor: (d: LiveStation) => [...d.color, 60],
      getLineColor: (d: LiveStation) => [...d.color, 200],
      stroked: true,
      filled: true,
      lineWidthMinPixels: 2,
      pickable: true,
      autoHighlight: true,
      onClick: onLayerClick,
    });

    const columns = new ColumnLayer({
      id: "columns",
      data: stations,
      getPosition: (d: LiveStation) => [d.lon, d.lat],
      getElevation: (d: LiveStation) => d.elevation,
      radius: 35000,
      getFillColor: (d: LiveStation) => [...d.color, 210],
      pickable: true,
      extruded: true,
      autoHighlight: true,
      onClick: onLayerClick,
    });

    return [scatter, columns];
  }, [stations, onLayerClick]);

  return (
    <div className="relative mb-4 overflow-hidden rounded-xl border border-border" style={{ height: 500 }}>
      <p className="absolute left-4 top-4 z-10 font-mono text-[10px] tracking-[2px] text-primary uppercase">
        🗺 Risk Map · Click anywhere for info
      </p>
      <Map
        mapLib={maplibregl}
        initialViewState={{
          latitude: 15,
          longitude: 20,
          zoom: 1.8,
          pitch,
          bearing: -5,
        }}
        onClick={handleMapClick}
        mapStyle="https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
        style={{ width: "100%", height: "100%" }}
        renderWorldCopies={false}
      >
        <DeckGLOverlay layers={layers} />
        
        {selectedInfo && (
          <Popup
            latitude={selectedInfo.lat}
            longitude={selectedInfo.lon}
            anchor="bottom"
            onClose={() => setSelectedInfo(null)}
            closeOnClick={false}
            className="z-50"
          >
            <div className="p-3 min-w-[150px] border-l-4 border-primary">
              <p className="font-mono text-[10px] font-bold text-primary uppercase tracking-wider mb-1">
                Selected Location
              </p>
              <div className="space-y-1">
                <p className="font-mono text-xs text-foreground flex justify-between">
                  <span className="text-muted-foreground mr-2">Lat:</span>
                  <span className="font-bold">{selectedInfo.lat.toFixed(4)}</span>
                </p>
                <p className="font-mono text-xs text-foreground flex justify-between">
                  <span className="text-muted-foreground mr-2">Lon:</span>
                  <span className="font-bold">{selectedInfo.lon.toFixed(4)}</span>
                </p>
              </div>
            </div>
          </Popup>
        )}
      </Map>
    </div>
  );
}
