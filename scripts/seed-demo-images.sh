#!/usr/bin/env bash
set -euo pipefail

API_BASE="${API_BASE:-http://localhost:3001/api}"
ASSET_DIR="${ASSET_DIR:-scripts/demo-assets}"
FORCE="${FORCE:-0}"
AUTH_TOKEN="${AUTH_TOKEN:-}"

api_curl() {
  if [ -n "$AUTH_TOKEN" ]; then
    curl -fsS -H "Authorization: Bearer $AUTH_TOKEN" "$@"
  else
    curl -fsS "$@"
  fi
}

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "Missing required command: $1"
    exit 1
  }
}

content_type_for_file() {
  case "$1" in
    *.jpg|*.jpeg) echo "image/jpeg" ;;
    *.png) echo "image/png" ;;
    *.webp) echo "image/webp" ;;
    *.avif) echo "image/avif" ;;
    *)
      echo "Unsupported image type: $1"
      exit 1
      ;;
  esac
}

get_car_id_by_vin() {
  local vin="$1"

  api_curl "$API_BASE/cars?pageSize=100" \
    | jq -r --arg vin "$vin" '.items[] | select(.vin == $vin) | .id' \
    | head -n 1
}

get_image_count() {
  local car_id="$1"

  api_curl "$API_BASE/cars/$car_id/images" \
    | jq 'length'
}

upload_and_attach() {
  local vin="$1"
  local filename="$2"
  local alt_text="$3"
  local order="${4:-0}"

  local file_path="$ASSET_DIR/$filename"

  if [ ! -f "$file_path" ]; then
    echo "Image file not found: $file_path"
    exit 1
  fi

  local car_id
  car_id="$(get_car_id_by_vin "$vin")"

  if [ -z "$car_id" ] || [ "$car_id" = "null" ]; then
    echo "No car found for VIN: $vin"
    exit 1
  fi

  echo "Found car VIN $vin -> carId=$car_id"

  local existing_count
  existing_count="$(get_image_count "$car_id")"

  if [ "$existing_count" -gt 0 ] && [ "$FORCE" != "1" ]; then
    echo "Skipping $filename: car already has $existing_count image(s). Use FORCE=1 to upload anyway."
    echo
    return 0
  fi

  local content_type
  content_type="$(content_type_for_file "$filename")"

  echo "Requesting presigned upload URL for $filename..."

  local presign_payload
  presign_payload="$(jq -n \
    --arg carId "$car_id" \
    --arg filename "$filename" \
    --arg contentType "$content_type" \
    '{carId: $carId, filename: $filename, contentType: $contentType}')"

  local presign_response
  presign_response="$(api_curl -X POST "$API_BASE/uploads/presign" \
  -H "Content-Type: application/json" \
  -d "$presign_payload")"

  local upload_url
  local image_key
  local public_url

  upload_url="$(echo "$presign_response" | jq -r '.uploadUrl // .url')"
  image_key="$(echo "$presign_response" | jq -r '.key')"
  public_url="$(echo "$presign_response" | jq -r '.publicUrl // empty')"

  if [ -z "$upload_url" ] || [ "$upload_url" = "null" ]; then
    echo "Backend did not return uploadUrl/url"
    echo "$presign_response" | jq
    exit 1
  fi

  if [ -z "$image_key" ] || [ "$image_key" = "null" ]; then
    echo "Backend did not return key"
    echo "$presign_response" | jq
    exit 1
  fi

  echo "Uploading to S3 key: $image_key"

  curl -fsS -X PUT \
    -H "Content-Type: $content_type" \
    -H "x-amz-server-side-encryption: AES256" \
    --upload-file "$file_path" \
    "$upload_url"

  echo
  echo "Upload completed."

  if [ -n "$public_url" ]; then
    echo "Public URL: $public_url"
    curl -fsSI "$public_url" | head -n 5 || true
  fi

  echo
  echo "Attaching image metadata to car..."

  local attach_payload
  attach_payload="$(jq -n \
    --arg s3KeyOriginal "$image_key" \
    --arg altText "$alt_text" \
    --argjson order "$order" \
    '{s3KeyOriginal: $s3KeyOriginal, altText: $altText, order: $order}')"

  api_curl -X POST "$API_BASE/cars/$car_id/images" \
  -H "Content-Type: application/json" \
  -d "$attach_payload" | jq

  echo "Done: $alt_text"
  echo
}

need_cmd curl
need_cmd jq

echo "Using API_BASE=$API_BASE"
echo "Using ASSET_DIR=$ASSET_DIR"
echo

upload_and_attach "1HGCM82633A004352" "toyota-2019.jpeg" "Toyota Camry front view" 0
upload_and_attach "2HGES16555H123456" "honda-2018.jpeg" "Honda Civic front view" 0
upload_and_attach "3VWFE21C04M000001" "volkswagen-2020.jpeg" "Volkswagen Jetta front view" 0

echo "Verifying car image URLs..."
api_curl "$API_BASE/cars?pageSize=100" \
  | jq '.items[] | {vin, make, model, primaryImageUrl}'