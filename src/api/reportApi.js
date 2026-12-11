import axios from "axios";
import { API_ENDPOINTS } from "../utils/apiConfig";

export const getReportIssueTypes = async (token) => {
  const response = await axios.post(
    API_ENDPOINTS.REPORT_ISSUE_TYPES,
    {},
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  return response.data;
};

export const getGuesthouseNames = async (token) => {
  const response = await axios.post(
    API_ENDPOINTS.GUESTHOUSE_NAMES,
    {},
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  return response.data;
};

export const getMyReports = async (payload = {}, token) => {
  const response = await axios.post(API_ENDPOINTS.REPORT_LIST, payload, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  return response.data;
};

export const submitReport = async (formData, token) => {
  const response = await axios.post(API_ENDPOINTS.REPORT_CREATE, formData, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "multipart/form-data",
    },
  });
  return response.data;
};
