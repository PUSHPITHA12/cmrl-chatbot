import os
import csv
import math

class GTFSScheduler:
    def __init__(self, gtfs_dir, db=None):
        self.gtfs_dir = gtfs_dir
        self.db = db
        self.stops_map = {
            "WND": ("timepoint", "WND"),
            "WN": ("timepoint", "WN"),
            "WT": ("intermediate", "WN", "WP", 1/8),
            "WTT": ("intermediate", "WN", "WP", 2/8),
            "KP": ("intermediate", "WN", "WP", 3/8),
            "TG": ("intermediate", "WN", "WP", 4/8),
            "NW": ("intermediate", "WN", "WP", 5/8),
            "TP": ("intermediate", "WN", "WP", 6/8),
            "STC": ("intermediate", "WN", "WP", 7/8),
            "WP": ("timepoint", "WP"),
            "MN": ("intermediate", "WP", "CC", 1/3),
            "HC": ("intermediate", "WP", "CC", 2/3),
            "CC": ("timepoint", "CC"),
            "GE": ("intermediate", "CC", "AGDM", 1/4),
            "LIC": ("intermediate", "CC", "AGDM", 2/4),
            "TL": ("intermediate", "CC", "AGDM", 3/4),
            "AGDM": ("timepoint", "AGDM"),
            "TN": ("intermediate", "AGDM", "GDY", 1/5),
            "ND": ("intermediate", "AGDM", "GDY", 2/5),
            "SP": ("intermediate", "AGDM", "GDY", 3/5),
            "LM": ("intermediate", "AGDM", "GDY", 4/5),
            "GDY": ("timepoint", "GDY"),
            "ALN": ("timepoint", "ALN"),
            "NR": ("intermediate", "ALN", "MKE", 0.5),
            "MKE": ("timepoint", "MKE"),
            "APT": ("timepoint", "APT"),
            "EGM": ("timepoint", "EGM"),
            "NEL": ("timepoint", "NEL"),
            "KMC": ("timepoint", "KOT"),
            "PAC": ("intermediate", "KOT", "CMB", 1/7),
            "SN": ("intermediate", "KOT", "CMB", 2/7),
            "ANE": ("intermediate", "KOT", "CMB", 3/7),
            "ANT": ("intermediate", "KOT", "CMB", 4/7),
            "TM": ("intermediate", "KOT", "CMB", 5/7),
            "KB": ("intermediate", "KOT", "CMB", 6/7),
            "CMBT": ("timepoint", "CMB"),
            "AB": ("intermediate", "CMB", "ALN", 1/5),
            "VP": ("intermediate", "CMB", "ALN", 2/5),
            "AN": ("intermediate", "CMB", "ALN", 3/5),
            "EK": ("intermediate", "CMB", "ALN", 4/5),
            "STM": ("timepoint", "STM")
        }
        
        self.stop_names = {
            "WND": "Wimco Nagar Depot",
            "WN": "Wimco Nagar",
            "WT": "Thiruvottiyur",
            "WTT": "Thiruvottiyur Theradi",
            "KP": "Kaladipet",
            "TG": "Tollgate",
            "NW": "New Washermanpet",
            "TP": "Tondiarpet",
            "STC": "Sir Theagaraya College",
            "WP": "Washermenpet",
            "MN": "Mannadi",
            "HC": "High Court",
            "CC": "MGR Central Metro",
            "GE": "Government Estate",
            "LIC": "LIC",
            "TL": "Thousand Lights",
            "AGDM": "AG-DMS",
            "TN": "Teynampet",
            "ND": "Nandanam",
            "SP": "Saidapet",
            "LM": "Little Mount",
            "GDY": "Guindy",
            "ALN": "Alandur Metro",
            "NR": "Nanganallur Road",
            "MKE": "Meenambakkam",
            "APT": "Chennai Airport",
            "EGM": "Egmore",
            "NEL": "Nehru Park",
            "KMC": "Kilpauk Medical College",
            "PAC": "Pachaiyappa's College",
            "SN": "Shenoy Nagar",
            "ANE": "Anna Nagar East",
            "ANT": "Anna Nagar Tower",
            "TM": "Thirumangalam",
            "KB": "Koyambedu",
            "CMBT": "CMBT",
            "AB": "Arumbakkam",
            "VP": "Vadapalani",
            "AN": "Ashok Nagar",
            "EK": "Ekkattuthangal",
            "STM": "St. Thomas Mount"
        }

        self.routes = {}
        self.trips = {}
        self.calendar = {}
        self.frequencies = {}
        self.stop_times = {}
        self.load_data()

    def parse_time_to_mins(self, time_str):
        parts = time_str.strip().split(":")
        return int(parts[0]) * 60 + int(parts[1])

    def format_mins_to_time(self, mins):
        h = (mins // 60) % 24
        m = mins % 60
        h12 = h % 12
        if h12 == 0:
            h12 = 12
        ampm = "AM" if h < 12 else "PM"
        return f"{h12}:{m:02d} {ampm}"

    def load_data(self):
        with open(os.path.join(self.gtfs_dir, "routes.txt"), "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                self.routes[row["route_id"]] = row

        with open(os.path.join(self.gtfs_dir, "calendar.txt"), "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                self.calendar[row["service_id"]] = row

        with open(os.path.join(self.gtfs_dir, "trips.txt"), "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                self.trips[row["trip_id"]] = row

        with open(os.path.join(self.gtfs_dir, "frequencies.txt"), "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                trip_id = row["trip_id"]
                if trip_id not in self.frequencies:
                    self.frequencies[trip_id] = []
                self.frequencies[trip_id].append({
                    "start_time": self.parse_time_to_mins(row["start_time"]),
                    "end_time": self.parse_time_to_mins(row["end_time"]),
                    "headway": int(row["headway_secs"]) // 60
                })

        with open(os.path.join(self.gtfs_dir, "stop_times.txt"), "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                trip_id = row["trip_id"]
                if trip_id not in self.stop_times:
                    self.stop_times[trip_id] = []
                self.stop_times[trip_id].append({
                    "arrival_time": self.parse_time_to_mins(row["arrival_time"]),
                    "departure_time": self.parse_time_to_mins(row["departure_time"]),
                    "stop_id": row["stop_id"],
                    "stop_sequence": int(row["stop_sequence"])
                })
        for trip_id in self.stop_times:
            self.stop_times[trip_id].sort(key=lambda x: x["stop_sequence"])

    def get_service_id_for_day(self, day_of_week):
        for service_id, days in self.calendar.items():
            if day_of_week == 0 and days["sunday"] == "1":
                return service_id
            elif day_of_week == 6 and days["saturday"] == "1":
                return service_id
            elif 1 <= day_of_week <= 5 and days["monday"] == "1":
                return service_id
        return None

    def normalize_station_name(self, name):
        if not name:
            return ""
        name = name.upper().strip()
        name = name.replace("PURATCHI THALAIVAR DR.M.G.RAMACHANDRAN ", "")
        name = name.replace("PURATCHI THALAIVAR DR.M.G.RAMACHANDRA N ", "")
        name = name.replace("PURATCHI THALAIVI DR.J.JAYALALITHA ", "")
        name = name.replace("ARIGNAR ANNA ", "")
        name = name.replace("MGR ", "")
        name = name.replace(" METRO", "")
        name = name.replace(" STATION", "")
        name = name.replace(".", "").strip()
        name = name.replace("'", "")
        name = name.replace(" ", "")
        name = name.replace("-", "")
        name = name.replace("⇄", "").replace("TERMINUS", "")
        
        fixes = {
            "AIRPORT": "APT",
            "CHENNAIINTERNATIONALAIRPORT": "APT",
            "CHENNAIAIRPORT": "APT",
            "THOUSANDLIGHT": "TL",
            "THOUSANDLIGHTS": "TL",
            "WASHERMENPET": "WP",
            "WASHERMANPET": "WP",
            "NEWWASHERMENPET": "NW",
            "NEWWASHERMANPET": "NW",
            "THIRUVOTRIYUR": "WT",
            "THIRUVOTTRIYUR": "WT",
            "THIRUVOTRIYURTHEREDI": "WTT",
            "THIRUVOTTRIYURTHERADI": "WTT",
            "PACHIAPPASCOLLEGE": "PAC",
            "PACHAIYAPPASCOLLEGE": "PAC",
            "THYAGARAYACOLLEGE": "STC",
            "SIRTHEAGARAYACOLLEGE": "STC",
            "CENTRAL": "CC",
            "MGRCENTRAL": "CC",
            "MGRCENTRALMETRO": "CC",
            "ALANDUR": "ALN",
            "ALANDURMETRO": "ALN",
            "AGDMS": "AGDM",
            "KILPAUK": "KMC",
            "KILPAUKMEDICALCOLLEGE": "KMC"
        }
        return fixes.get(name, name)

    def get_stop_id(self, name):
        if name in self.stops_map:
            return name
        norm = self.normalize_station_name(name)
        if norm in self.stops_map:
            return norm
        for stop_id, stop_name in self.stop_names.items():
            if self.normalize_station_name(stop_name) == norm:
                return stop_id
        return None

    def get_station_time_on_trip(self, station_id, trip_id):
        stop_seq = self.stop_times.get(trip_id, [])
        if not stop_seq:
            return None
        
        info = self.stops_map.get(station_id)
        if not info:
            return None
            
        if info[0] == "timepoint":
            target_id = info[1]
            for s in stop_seq:
                if s["stop_id"] == target_id:
                    return s["departure_time"]
            return None
        elif info[0] == "intermediate":
            p_id, q_id, ratio = info[1], info[2], info[3]
            t_p, t_q = None, None
            for s in stop_seq:
                if s["stop_id"] == p_id:
                    t_p = s["departure_time"]
                elif s["stop_id"] == q_id:
                    t_q = s["departure_time"]
            if t_p is not None and t_q is not None:
                t_interpolated = (1 - ratio) * t_p + ratio * t_q
                return int(round(t_interpolated))
            return None
        return None

    def generate_schedule(self, from_station, to_station, day_of_week, via_interchange=None):
        from_id = self.get_stop_id(from_station)
        to_id = self.get_stop_id(to_station)
        if not from_id or not to_id:
            return []

        service_id = self.get_service_id_for_day(day_of_week)
        if not service_id:
            return []

        departures = []
        for trip_id, trip in self.trips.items():
            if trip["service_id"] != service_id:
                continue

            t_a = self.get_station_time_on_trip(from_id, trip_id)
            t_b = self.get_station_time_on_trip(to_id, trip_id)

            if t_a is not None and t_b is not None and t_a < t_b:
                route_info = self.routes.get(trip["route_id"], {})
                route_name = route_info.get("route_short_name", "Metro")
                route_color = "#" + route_info.get("route_color", "2563eb")
                
                trip_freqs = self.frequencies.get(trip_id, [])
                
                stop_seq = self.stop_times[trip_id]
                base_start = stop_seq[0]["departure_time"]
                offset_a = t_a - base_start
                offset_b = t_b - base_start
                travel_time = offset_b - offset_a
                
                first_freq_start = trip_freqs[0]["start_time"] if trip_freqs else 9999
                
                if base_start < first_freq_start:
                    departures.append({
                        "dep": t_a,
                        "arr": t_b,
                        "route": route_name,
                        "color": route_color,
                        "headsign": trip["trip_headsign"]
                    })
                
                for freq in trip_freqs:
                    t = freq["start_time"]
                    while t <= freq["end_time"]:
                        departures.append({
                            "dep": t + offset_a,
                            "arr": t + offset_b,
                            "route": route_name,
                            "color": route_color,
                            "headsign": trip["trip_headsign"]
                        })
                        t += freq["headway"]

        departures.sort(key=lambda x: x["dep"])
        
        unique_deps = []
        seen = set()
        for dep in departures:
            key = (dep["dep"], dep["route"])
            if key not in seen:
                seen.add(key)
                unique_deps.append(dep)
        
        # Apply crowdsourced feedback adjustments before returning/interchanging
        if self.db is not None and unique_deps:
            day_map = {0: "SUN", 6: "SAT"}
            day_type = day_map.get(day_of_week, "WD")
            
            from_name = self.stop_names.get(from_id, from_id)
            to_name = self.stop_names.get(to_id, to_id)
            norm_from = self.normalize_station_name(from_name)
            norm_to = self.normalize_station_name(to_name)
            
            try:
                cursor = self.db.schedule_feedback.find({"day_type": day_type})
                feedbacks = []
                for doc in cursor:
                    doc_from = self.normalize_station_name(doc.get("from_station", ""))
                    doc_to = self.normalize_station_name(doc.get("to_station", ""))
                    if doc_from == norm_from and doc_to == norm_to:
                        time_str = doc.get("time_observed")
                        if time_str and ":" in time_str:
                            parts = time_str.split(":")
                            mins = int(parts[0]) * 60 + int(parts[1])
                            feedbacks.append(mins)
                
                if feedbacks:
                    feedbacks.sort()
                    groups = []
                    for m in feedbacks:
                        added = False
                        for g in groups:
                            avg_g = sum(g) / len(g)
                            if abs(m - avg_g) <= 10:
                                g.append(m)
                                added = True
                                break
                        if not added:
                            groups.append([m])
                            
                    valid_groups = [g for g in groups if len(g) >= 3]
                    
                    if valid_groups:
                        adjusted_schedule = []
                        matched_group_indices = set()
                        
                        travel_times = [t["arr"] - t["dep"] for t in unique_deps if "interchange" not in t]
                        avg_travel_time = int(round(sum(travel_times) / len(travel_times))) if travel_times else 15
                        
                        route_name = unique_deps[0]["route"] if unique_deps else "Metro"
                        route_color = unique_deps[0]["color"] if unique_deps else "#2563eb"
                        headsign = unique_deps[0]["headsign"] if unique_deps else "Metro"
                        
                        for train in unique_deps:
                            matched_g_idx = -1
                            min_diff = 9999
                            for idx, g in enumerate(valid_groups):
                                avg_obs = int(round(sum(g) / len(g)))
                                diff = abs(train["dep"] - avg_obs)
                                if diff <= 15 and diff < min_diff:
                                    min_diff = diff
                                    matched_g_idx = idx
                                    
                            if matched_g_idx != -1:
                                avg_obs = int(round(sum(valid_groups[matched_g_idx]) / len(valid_groups[matched_g_idx])))
                                travel_time = train["arr"] - train["dep"]
                                adjusted_train = dict(train)
                                adjusted_train["dep"] = avg_obs
                                adjusted_train["arr"] = avg_obs + travel_time
                                adjusted_train["crowdsourced_delay"] = True
                                adjusted_train["original_dep"] = train["dep"]
                                adjusted_schedule.append(adjusted_train)
                                matched_group_indices.add(matched_g_idx)
                            else:
                                adjusted_schedule.append(train)
                                
                        for idx, g in enumerate(valid_groups):
                            if idx not in matched_group_indices:
                                avg_obs = int(round(sum(g) / len(g)))
                                new_train = {
                                    "dep": avg_obs,
                                    "arr": avg_obs + avg_travel_time,
                                    "route": route_name,
                                    "color": route_color,
                                    "headsign": f"{headsign} (Reported)",
                                    "crowdsourced_new": True
                                }
                                adjusted_schedule.append(new_train)
                                
                        adjusted_schedule.sort(key=lambda x: x["dep"])
                        unique_deps = adjusted_schedule
            except Exception as e:
                print(f"[ERROR] Applying crowdsourced feedback: {e}")
        
        if unique_deps:
            return unique_deps
            
        # Try interchange routing
        interchanges = ["CC", "ALN"]
        if via_interchange:
            via_id = self.get_stop_id(via_interchange)
            if via_id in interchanges:
                interchanges = [via_id]
        best_schedule = []
        for ichg in interchanges:
            if from_id == ichg or to_id == ichg:
                continue
            leg1 = self.generate_schedule(from_id, ichg, day_of_week)
            leg2 = self.generate_schedule(ichg, to_id, day_of_week)
            if leg1 and leg2:
                connected = []
                for t1 in leg1:
                    t2 = next((x for x in leg2 if x["dep"] >= t1["arr"] + 3), None)
                    if t2:
                        connected.append({
                            "dep": t1["dep"],
                            "arr": t2["arr"],
                            "route": t1["route"] + " ➔ " + t2["route"],
                            "color": t1["color"],
                            "headsign": t2["headsign"],
                            "interchange": {
                                "station_name": self.stop_names.get(ichg, ichg),
                                "arr_time": t1["arr"],
                                "dep_time": t2["dep"]
                            }
                        })
                if connected and (not best_schedule or connected[0]["arr"] - connected[0]["dep"] < best_schedule[0]["arr"] - best_schedule[0]["dep"]):
                    best_schedule = connected
        return best_schedule
