package com.assetguardian.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.assetguardian.backend.api.dto.UnregisteredStockItemRequest;
import com.assetguardian.backend.domain.Asset;
import com.assetguardian.backend.domain.AssetAssignment;
import com.assetguardian.backend.domain.AssignmentStatus;
import com.assetguardian.backend.domain.Space;
import com.assetguardian.backend.domain.Station;
import com.assetguardian.backend.domain.UnregisteredStockItem;
import com.assetguardian.backend.domain.UnregisteredStockItemStatus;
import com.assetguardian.backend.repository.AssetAssignmentRepository;
import com.assetguardian.backend.repository.AssetRepository;
import com.assetguardian.backend.repository.SpaceRepository;
import com.assetguardian.backend.repository.StationRepository;
import com.assetguardian.backend.repository.UnregisteredStockItemPhotoRepository;
import com.assetguardian.backend.repository.UnregisteredStockItemRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class UnregisteredStockItemServiceTest {

    private final UnregisteredStockItemRepository items = mock(UnregisteredStockItemRepository.class);
    private final UnregisteredStockItemPhotoRepository photos = mock(UnregisteredStockItemPhotoRepository.class);
    private final AssetRepository assets = mock(AssetRepository.class);
    private final StationRepository stations = mock(StationRepository.class);
    private final SpaceRepository spaces = mock(SpaceRepository.class);
    private final AssetAssignmentRepository assignments = mock(AssetAssignmentRepository.class);
    private final InventoryCommandService commands = mock(InventoryCommandService.class);
    private final UnregisteredStockItemService service = new UnregisteredStockItemService(items, photos, assets, stations, spaces, assignments, commands);

    @Test
    void createsPendingItemWithoutInventingAssetCode() {
        when(items.nextProvisionalCode()).thenReturn(7L);
        when(items.save(any(UnregisteredStockItem.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.create(
            new UnregisteredStockItemRequest("Teclado", "Teclado USB preto", "Dell", "KB216", null, "Etiqueta ausente", "FAIR", "WORKING", "Todas as teclas funcionam; teclas A/S/D desgastadas", null, null, null),
            "gabriel"
        );

        assertEquals("PEND-00007", response.provisionalCode());
        assertEquals("PENDING", response.status());
        assertEquals("gabriel", response.foundBy());
        assertEquals("FAIR", response.conditionGrade());
        assertEquals("WORKING", response.functionalStatus());
        assertNull(response.registeredAssetId());
        verify(items).save(any(UnregisteredStockItem.class));
    }

    @Test
    void linksPendingItemToDefinitiveAssetAndKeepsHistory() {
        UnregisteredStockItem item = new UnregisteredStockItem();
        item.setProvisionalCode("PEND-00007");
        item.setType("Teclado");
        item.setDescription("Teclado USB preto");
        item.setStatus(UnregisteredStockItemStatus.PENDING);
        item.setConditionGrade("FAIR");
        item.setFunctionalStatus("WORKING");
        item.setConditionNotes("Todas as teclas funcionam; letras desgastadas");
        Asset asset = new Asset();
        asset.setAssetCode("2041");

        when(items.findById(7L)).thenReturn(Optional.of(item));
        when(assets.findByAssetCodeIgnoreCase("2041")).thenReturn(Optional.of(asset));
        when(items.save(item)).thenReturn(item);
        when(photos.findByItemIdOrderByUploadedAt(7L)).thenReturn(List.of());

        var response = service.resolve(7L, "2041", "gabriel");

        assertEquals("REGISTERED", response.status());
        assertEquals("2041", response.registeredAssetCode());
        assertEquals("gabriel", response.resolvedBy());
        assertEquals("FAIR", asset.getConditionGrade());
        assertEquals("WORKING", asset.getFunctionalStatus());
        assertEquals("Todas as teclas funcionam; letras desgastadas", asset.getConditionNotes());
        verify(assets).save(asset);
        verify(commands, never()).linkAsset(anyLong(), anyLong(), any(), any());
    }

    @Test
    void pendingItemFoundAtStationKeepsLocationAndTag() {
        Station station = new Station();
        station.setId(12L);
        station.setCode("PNL-REC");
        when(stations.findById(12L)).thenReturn(Optional.of(station));
        when(items.nextProvisionalCode()).thenReturn(8L);
        when(items.save(any(UnregisteredStockItem.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.create(
            new UnregisteredStockItemRequest("Mobiliario", "Banco de espera 3 lugares", null, null, null, null, "GOOD", "WORKING", "Sem avarias", null, 12L, " 1890 "),
            "estagiario"
        );

        assertEquals("PNL-REC", response.stationCode());
        assertEquals("1890", response.tagNumber());
    }

    @Test
    void resolvingItemFoundAtStationLinksAssetToThatStation() {
        Station station = new Station();
        station.setId(12L);
        station.setCode("PNL-REC");
        UnregisteredStockItem item = new UnregisteredStockItem();
        item.setProvisionalCode("PEND-00008");
        item.setStatus(UnregisteredStockItemStatus.PENDING);
        item.setStation(station);
        Asset asset = new Asset();
        asset.setId(55L);
        asset.setAssetCode("1890");

        when(items.findById(8L)).thenReturn(Optional.of(item));
        when(assets.findByAssetCodeIgnoreCase("1890")).thenReturn(Optional.of(asset));
        when(assignments.findByAssetIdAndStatus(55L, AssignmentStatus.ACTIVE)).thenReturn(Optional.empty());
        when(items.save(item)).thenReturn(item);
        when(photos.findByItemIdOrderByUploadedAt(8L)).thenReturn(List.of());

        service.resolve(8L, "1890", "gabriel");

        verify(commands).linkAsset(eq(55L), eq(12L), eq("gabriel"), any());
    }

    @Test
    void resolvingDoesNotMoveAssetThatAlreadyHasAStation() {
        Station station = new Station();
        station.setId(12L);
        station.setCode("PNL-REC");
        UnregisteredStockItem item = new UnregisteredStockItem();
        item.setProvisionalCode("PEND-00009");
        item.setStatus(UnregisteredStockItemStatus.PENDING);
        item.setStation(station);
        Asset asset = new Asset();
        asset.setId(56L);
        asset.setAssetCode("1891");

        when(items.findById(9L)).thenReturn(Optional.of(item));
        when(assets.findByAssetCodeIgnoreCase("1891")).thenReturn(Optional.of(asset));
        when(assignments.findByAssetIdAndStatus(56L, AssignmentStatus.ACTIVE)).thenReturn(Optional.of(new AssetAssignment()));
        when(items.save(item)).thenReturn(item);
        when(photos.findByItemIdOrderByUploadedAt(9L)).thenReturn(List.of());

        service.resolve(9L, "1891", "gabriel");

        verify(commands, never()).linkAsset(anyLong(), anyLong(), any(), any());
    }

    @Test
    void departmentItemGoesToTheDepartmentItemsWhenResolved() {
        Space space = new Space();
        space.setId(2L);
        space.setName("Reconhecimento de Firma");
        Station general = new Station();
        general.setId(40L);
        general.setCode("DEP-REC");
        general.setDepartmentGeneral(true);
        when(spaces.findById(2L)).thenReturn(Optional.of(space));
        when(items.nextProvisionalCode()).thenReturn(10L);
        when(items.save(any(UnregisteredStockItem.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var created = service.create(
            new UnregisteredStockItemRequest("Mobiliario", "Banco de espera 3 lugares", null, null, null, null, "GOOD", "WORKING", "Sem avarias", 2L, null, null),
            "estagiario"
        );
        assertEquals("Reconhecimento de Firma", created.spaceName());
        assertNull(created.stationCode());

        UnregisteredStockItem item = new UnregisteredStockItem();
        item.setProvisionalCode("PEND-00010");
        item.setStatus(UnregisteredStockItemStatus.PENDING);
        item.setSpace(space);
        Asset asset = new Asset();
        asset.setId(57L);
        asset.setAssetCode("1895");
        when(items.findById(10L)).thenReturn(Optional.of(item));
        when(assets.findByAssetCodeIgnoreCase("1895")).thenReturn(Optional.of(asset));
        when(assignments.findByAssetIdAndStatus(57L, AssignmentStatus.ACTIVE)).thenReturn(Optional.empty());
        when(stations.findFirstBySpaceIdAndDepartmentGeneralTrue(2L)).thenReturn(Optional.of(general));
        when(items.save(item)).thenReturn(item);
        when(photos.findByItemIdOrderByUploadedAt(10L)).thenReturn(List.of());

        service.resolve(10L, "1895", "gabriel");

        verify(commands).linkAsset(eq(57L), eq(40L), eq("gabriel"), any());
    }
}
