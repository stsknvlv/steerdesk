import type { Ticket } from "./project";

export const jiraSnapshot = "2026-12-01T13:39:53Z";
export const jiraProjects: Record<string, string> = {
  "AMC": "Atlas Manufacturing Co",
  "BL": "Bluebird Logistics",
  "CPRG": "Cedar & Pine Retail Group",
  "HES": "Helios Energy Systems",
  "NA": "Northwind Analytics",
  "SFG": "Summit Financial Group"
};
export const jiraIssues: Ticket[] = [
  {
    "id": "AMC-1",
    "title": "Billing rules (contract reference)",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:18:32.367Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:30:14.184Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:31:46.349Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:31:49.205Z"
      }
    ]
  },
  {
    "id": "AMC-2",
    "title": "ERP data cleanup",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:18:35.412Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:53.853Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:31:51.351Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:31:53.987Z"
      }
    ]
  },
  {
    "id": "AMC-3",
    "title": "Supplier portal",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:18:38.497Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T14:29:56.514Z"
      }
    ]
  },
  {
    "id": "AMC-4",
    "title": "Supplier portal file validation",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:53.326Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T15:19:19.065Z"
      }
    ]
  },
  {
    "id": "AMC-5",
    "title": "ERP cleanup handover",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:56.632Z"
      }
    ]
  },
  {
    "id": "BL-1",
    "title": "Billing rules (contract reference)",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:14:25.101Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:30:02.596Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:32:25.104Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:32:27.212Z"
      }
    ]
  },
  {
    "id": "BL-2",
    "title": "M1 Discovery and Design",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:14:28.518Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:23.146Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:32:29.418Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:32:57.335Z"
      }
    ]
  },
  {
    "id": "BL-3",
    "title": "M2 Backend API",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:14:31.704Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:25.881Z"
      }
    ]
  },
  {
    "id": "BL-4",
    "title": "M3 Frontend Portal",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:14:34.984Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T14:29:28.775Z"
      }
    ]
  },
  {
    "id": "BL-5",
    "title": "Portal user acceptance testing",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:31.963Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T15:19:09.808Z"
      }
    ]
  },
  {
    "id": "BL-6",
    "title": "Prepare M3 acceptance package",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:35.161Z"
      }
    ]
  },
  {
    "id": "CPRG-1",
    "title": "Billing rules (contract reference)",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:14:47.682Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:30:05.454Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:31:56.506Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:31:58.813Z"
      }
    ]
  },
  {
    "id": "CPRG-2",
    "title": "Checkout page incident",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:14:51.447Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:31.359Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:32:00.744Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:32:02.951Z"
      }
    ]
  },
  {
    "id": "CPRG-3",
    "title": "Product feed fixes",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:14:54.345Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:34.233Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:32:04.637Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:32:06.895Z"
      }
    ]
  },
  {
    "id": "CPRG-4",
    "title": "Monthly maintenance",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:14:57.043Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T14:29:36.973Z"
      }
    ]
  },
  {
    "id": "CPRG-5",
    "title": "October support planning",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:37.310Z"
      }
    ]
  },
  {
    "id": "CPRG-6",
    "title": "Investigate catalog sync warning",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:40.847Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T15:19:11.795Z"
      }
    ]
  },
  {
    "id": "HES-1",
    "title": "Billing rules (contract reference)",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:15:15.234Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:30:08.353Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:32:09.617Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:32:11.953Z"
      }
    ]
  },
  {
    "id": "HES-2",
    "title": "Grid Monitoring Dashboard",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:15:18.464Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T14:29:40.021Z"
      }
    ]
  },
  {
    "id": "HES-3",
    "title": "Legacy Reporting Migration (closed 2026-09-11)",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:15:21.804Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:43.022Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:32:14.353Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:32:17.063Z"
      }
    ]
  },
  {
    "id": "HES-4",
    "title": "Alert threshold review",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:43.439Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T15:19:14.293Z"
      }
    ]
  },
  {
    "id": "HES-5",
    "title": "Dashboard performance cleanup",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:45.502Z"
      }
    ]
  },
  {
    "id": "NA-1",
    "title": "Billing rules (contract reference)",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:13:41.380Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:59.802Z"
      }
    ]
  },
  {
    "id": "NA-2",
    "title": "Data pipeline design",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:13:44.691Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:10.906Z"
      }
    ]
  },
  {
    "id": "NA-3",
    "title": "Build ingestion service",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:13:53.573Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:14.187Z"
      }
    ]
  },
  {
    "id": "NA-4",
    "title": "Reporting dashboard",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:13:56.701Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T14:29:17.229Z"
      }
    ]
  },
  {
    "id": "NA-5",
    "title": "Testing and bug fixes",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:14:01.133Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T14:29:20.149Z"
      }
    ]
  },
  {
    "id": "NA-6",
    "title": "Production deployment",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:10.201Z"
      }
    ]
  },
  {
    "id": "NA-7",
    "title": "Dashboard access improvements",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:12.668Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T15:19:06.804Z"
      }
    ]
  },
  {
    "id": "SFG-1",
    "title": "Billing rules (contract reference)",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:15:47.491Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:30:11.180Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:31:31.899Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:31:34.334Z"
      }
    ]
  },
  {
    "id": "SFG-2",
    "title": "Payment API integration",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:15:51.044Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:45.789Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:31:37.140Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:31:39.503Z"
      }
    ]
  },
  {
    "id": "SFG-3",
    "title": "Security review fixes",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:15:53.744Z"
      },
      {
        "status": "Done",
        "at": "2026-09-30T14:29:48.312Z"
      },
      {
        "status": "In Progress",
        "at": "2026-10-15T09:31:41.558Z"
      },
      {
        "status": "Done",
        "at": "2026-10-15T09:31:43.450Z"
      }
    ]
  },
  {
    "id": "SFG-4",
    "title": "User acceptance testing",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T14:15:56.456Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T14:29:50.968Z"
      }
    ]
  },
  {
    "id": "SFG-5",
    "title": "UAT feedback fixes",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:47.948Z"
      },
      {
        "status": "In Progress",
        "at": "2026-09-30T15:19:17.107Z"
      }
    ]
  },
  {
    "id": "SFG-6",
    "title": "Prepare weekly client status update",
    "note": "",
    "history": [
      {
        "status": "To Do",
        "at": "2026-09-30T15:18:50.604Z"
      }
    ]
  }
];
