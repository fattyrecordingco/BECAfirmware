// Temporary test image for an identified standard BECA. Never write user settings.
#include <Arduino.h>
#include <esp_ota_ops.h>
#include <nvs.h>

static void report() {
  const auto *app = esp_ota_get_running_partition();
  nvs_stats_t stats = {};
  uint8_t mac[6] = {};
  esp_read_mac(mac, ESP_MAC_WIFI_STA);
  unsigned low[2] = {4095,4095}, high[2] = {};
  for (int i=0;i<32;++i) {
    for (int j=0;j<2;++j) {
      unsigned sample = analogRead(34+j);
      low[j] = min(sample,low[j]);
      high[j] = max(sample,high[j]);
    }
    delay(1);
  }
  const bool storageOk=nvs_get_stats(nullptr,&stats)==ESP_OK;
  Serial.printf("@R HEALTH {\"product\":\"BECA\",\"board\":\"standard\",\"role\":\"bench\","
    "\"mac\":\"%02X:%02X:%02X:%02X:%02X:%02X\",\"offset\":%u,\"capacity\":%u,"
    "\"flash\":%u,\"heap\":%u,\"nvs\":%d,\"free\":%u,\"cores\":%u,"
    "\"plant1\":[%u,%u],\"plant2\":[%u,%u],\"encoder\":[%d,%d,%d],"
    "\"jacks\":[%d,%d],\"ms\":%u}\n",
    mac[0],mac[1],mac[2],mac[3],mac[4],mac[5],app?app->address:0,app?app->size:0,
    ESP.getFlashChipSize(),ESP.getFreeHeap(),storageOk,
    (unsigned)stats.free_entries,ESP.getChipCores(),low[0],high[0],low[1],high[1],
    digitalRead(4),digitalRead(5),digitalRead(15),digitalRead(32),digitalRead(33),millis());
}
void setup() {
  Serial.begin(115200);
  pinMode(4, INPUT_PULLUP);
  pinMode(5, INPUT_PULLUP);
  for (int pin : {15,32,33}) pinMode(pin, INPUT_PULLDOWN);
}
void loop() {
  static char line[32];
  static size_t n = 0;
  for (int i=0;i<64 && Serial.available();++i) {
    int b=Serial.read();
    if (b=='\n') {
      line[n]=0;
      if (!strcmp(line,"@C HEALTH")) report();
      n=0;
    } else if (b!='\r' && n<sizeof(line)-1) line[n++]=char(b);
  }
  delay(1);
}
